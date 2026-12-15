"use client";
import { ThemeToggle } from "./theme-toggle";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesCombined,
  Atom,
  LayoutGrid,
  Compass,
  LibraryBig,
  UserRound,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
export function Navigation() {
  const path = usePathname()?.replace(/\/$/, "") || "/";
  const [search, show] = useState(false);
  return (
    <header className="mast">
      <div className="frame bar">
        <Link className="brand" href="/">
          <Atom size={35} strokeWidth={1.65} />
          Hypothesis
        </Link>
        <nav>
          {(
            [
              ["/", "Home", LayoutGrid],
              ["/discover", "Discover", Compass],
              ["/explore", "Explore", LibraryBig],
              ["/analysis", "Analysis", ChartNoAxesCombined],
              ["/profile", "Profile", UserRound],
            ] as const
          ).map(([href, name, I]) => (
            <Link
              key={href}
              href={href}
              aria-current={
                path === href ||
                (href === "/explore" && ["/study", "/compare"].includes(path))
                  ? "page"
                  : undefined
              }
            >
              <I size={17} />
              {name}
            </Link>
          ))}
        </nav>
        <div className="tools">
          <ThemeToggle />
          <button aria-label="Search research" onClick={() => show(!search)}>
            {search ? <X size={20} /> : <Search size={20} />}
          </button>
          <Link className="primary" href="/new">
            <Plus size={18} />
            New hypothesis
          </Link>
        </div>
        {search && (
          <form
            className="popsearch"
            action="/explore/"
            onKeyDown={(e) => {
              if (e.key === "Escape") show(false);
            }}
          >
            <input
              type="search"
              autoFocus
              name="q"
              placeholder="Search saved hypotheses"
              aria-label="Search saved hypotheses"
            />
            <button className="primary">Search</button>
          </form>
        )}
      </div>
    </header>
  );
}
