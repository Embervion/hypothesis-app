import assert from "node:assert/strict";
import Stripe from "stripe";
import {billing} from "../deployment/billing.mjs";
const base="https://app.hypothesis.fevdanlabs.com";
const env={STRIPE_MONTH_PRICE:"individual_month",STRIPE_YEAR_PRICE:"individual_year",STRIPE_ORG_MONTH_PRICE:"organization_month",STRIPE_ORG_YEAR_PRICE:"organization_year",STRIPE_WEBHOOK_SECRET:crypto.randomUUID()};
const sdk=new Stripe("mock");
let row,checkouts=[],subs=[],held=false;
const db={
 user:async token=>token==='verified'?{id:'a',email:'a@example.invalid'}:null,
 find:async (col,value)=>row?.[col]===value?row:null,
 create:async r=>{row={...r,status:'none'}},
 lock:async()=>held?null:row,
 update:async(id,fields)=>{assert.equal(id,row.customer_id);Object.assign(row,fields)}
};
const stripe={
 webhooks:sdk.webhooks,
 customers:{create:async()=>({id:'cus_qa'})},
 prices:{retrieve:async id=>({id,active:true,tax_behavior:"inclusive",currency:"usd",livemode:false,unit_amount:id.endsWith("month")?900:9000,recurring:{interval:id.split("_")[1],interval_count:1}})},
 checkout:{sessions:{
 create:async v=>{const session={...v,id:"cs_"+checkouts.length,url:"https://checkout.stripe.com/demo",status:"open",expires_at:Date.now()/1000+100};checkouts.push(session);return session},
 retrieve:async id=>checkouts.find(s=>s.id===id),expire:async id=>checkouts.find(s=>s.id===id).status="expired"
 }},
 billingPortal:{sessions:{create:async p=>{assert.equal(p.customer,"cus_qa");return {url:"https://billing.stripe.com/demo"}}}},
 subscriptions:{retrieve:async id=>subs.find(s=>s.id===id),list:async()=>({data:subs})}
};
const post=(route,body={},headers={},service=()=>({stripe,db}))=>billing(new Request(base+"/api/billing/"+route,{method:'POST',headers:{Origin:base,Authorization:"Bearer verified",...headers},body:JSON.stringify(body)}),env,service);
const order={interval:"month",audience:"individual",price:"untrusted",customer:"wrong"};
assert.equal((await post('checkout',order,{},undefined)).status,200);
assert.equal(checkouts[0].customer,"cus_qa");
assert.equal(checkouts[0].line_items[0].price,"individual_month");
assert.equal(checkouts[0].automatic_tax.enabled,true);
assert.equal((await post("checkout",order,{Authorization:''})).status,401);
assert.equal((await post("checkout",order,{Origin:'https://example.invalid'})).status,403);
assert.equal((await post('checkout',{...order,interval:'invalid'})).status,400);
assert.equal((await post('checkout',order)).status,200);
assert.equal(checkouts.length,1);
held=true;assert.equal((await post("checkout",order)).status,409);held=false;
await post("checkout",{audience:'organization',interval:'year'});
assert.equal(checkouts[0].status,"expired");assert.equal(checkouts[1].line_items[0].price,"organization_year");
assert.equal((await (await post('status')).json()).pro,false);
assert.equal((await post('portal')).status,200);
const event={id:'evt_qa',type:'checkout.session.completed',data:{object:{customer:"cus_qa"}},livemode:false};
const signed=(obj)=>post("webhook",obj,{"stripe-signature":sdk.webhooks.generateTestHeaderString({payload:JSON.stringify(obj),secret:env.STRIPE_WEBHOOK_SECRET})});
assert.equal((await post('webhook',event)).status,400);
assert.equal((await signed({...event,livemode:true})).status,400);
subs=[{customer:'cus_qa',metadata:{app:'hypothesis'},items:{data:[{price:{id:'organization_year'}}]},id:'sub_mock',status:'active',livemode:false}];
assert.equal((await signed(event)).status,200);
assert.equal((await (await post('status')).json()).pro,true);
assert.equal((await post('checkout',order)).status,409);
for(const change of [{customer:"other"},{livemode:true},{status:"past_due"},{metadata:{}},{items:{data:[]}}]){
 const original=subs[0];subs[0]={...original,...change};
 assert.equal((await (await post("status",{pro:true})).json()).pro,false);
 subs[0]=original;
}
subs[0].status="canceled";
assert.equal((await (await post("status")).json()).pro,false);
await signed(event);await signed(event);
assert.equal((await (await post('status')).json()).pro,false);
assert.equal((await billing(new Request(base+"/api/billing/status",{method:'POST'}),{})).status,503);
console.log("PASS checkout, tax, organization pricing, portal, authorization, duplicates, signatures, replay and cancellation with Stripe SDK and mocked network");
