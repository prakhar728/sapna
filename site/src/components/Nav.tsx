"use client";

import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LINKS, TEAM, NAV } from "@/lib/site";

export default function Nav(){
  const [open,setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function switchTheme(){
    const root = document.documentElement;
    root.dataset.theme = getComputedStyle(root).colorScheme === "dark" ? "light" : "dark";
  }

  return (
    <header ref={header} className="topbar" onKeyDown={e=>{
      if(e.key === "Escape" && open) { setOpen(false); menuButton.current?.focus(); }
    }} onBlur={e=>{if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);}}>
      <div className="wrap flex items-center justify-between">
        <a href="#" className="brand" onClick={()=>setOpen(false)}>
          <svg width="32" height="34" viewBox="0 0 32 34" aria-hidden>
            <path fill="currentColor" d="M1 14Q1 11 4 9L13 2Q16 0 19 2L28 9Q31 11 31 14V27Q31 32 26 32H6Q1 32 1 27Z"/>
            <path stroke="var(--bg)" strokeWidth="2.6" strokeLinecap="round" d="M7 18v3m4.5-7v11M16 10v18m4.5-12v7m4.5-6v4"/>
          </svg>
          {TEAM}
        </a>
        <nav id="sections" className={open ? "open" : ""} aria-label="Page sections">
          {NAV.map(([label,href])=><a key={href} href={href} onClick={()=>setOpen(false)}>{label}</a>)}
        </nav>
        <div className="flex items-center gap-1 sm:gap-3">
          <button className="theme" onClick={switchTheme} aria-label="Switch light and dark theme">
            <Moon size={19}/><Sun size={20}/>
          </button>
          <a href={LINKS.repo} className="cta primary">GitHub <ArrowUpRight size={16}/></a>
          <button className="menu" ref={menuButton} aria-controls="sections" aria-expanded={open} aria-label="Toggle navigation" onClick={event => {
            if (!open && event.detail === 0) {
              requestAnimationFrame(() => header.current?.querySelector<HTMLAnchorElement>("nav a")?.focus());
            }
            setOpen(!open);
          }}>
            {open?<X/>:<Menu/>}
          </button>
        </div>
      </div>
    </header>
  );
}
