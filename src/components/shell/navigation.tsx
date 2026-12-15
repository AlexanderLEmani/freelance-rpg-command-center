"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, Command, GitBranch, History, Radar, Swords } from "lucide-react";

const LINKS = [
  { href: "/", label: "Радар", icon: Radar },
  { href: "/gear", label: "Экипировка", icon: Swords },
  { href: "/skills", label: "Навыки", icon: GitBranch },
  { href: "/activity", label: "Журнал", icon: History },
  { href: "/arsenal", label: "Арсенал", icon: BriefcaseBusiness },
];

export function Navigation() {
  const pathname = usePathname();
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        <div className="brand-symbol"><Command size={21} /></div>
        <span>
          Freelance<span className="brand-rpg">RPG</span>
          <small>COMMAND CENTER</small>
        </span>
      </Link>
      <nav aria-label="Главная навигация">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={active ? "nav-link active" : "nav-link"} aria-current={active ? "page" : undefined}>
              <Icon size={15} /> {label}
            </Link>
          );
        })}
      </nav>
      <div className="local-status">
        <span className="live-dot" /> Локальная база · 127.0.0.1
      </div>
    </header>
  );
}
