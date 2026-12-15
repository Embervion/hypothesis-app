declare module "jstat" {
  export const jStat: {
    centralF: { cdf: (x: number, df1: number, df2: number) => number };
    studentt: { inv: (p: number, df: number) => number };
    normal: { inv: (p: number, mean: number, sd: number) => number };
  };
}
declare module "pdfmake/build/pdfmake";
declare module "pdfmake/build/vfs_fonts";
