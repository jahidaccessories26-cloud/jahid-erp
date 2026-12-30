// @ts-nocheck
"use client";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { auth, db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import Link from "next/link";
import { Menu, X, LayoutDashboard, Box, Package, Upload, Store, FileText, Users, ShoppingCart, Database, LogOut, Wallet, Warehouse, Tags, UserCog, Globe, Factory } from "lucide-react";
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [userName, setUserName] = useState("");
  const [activeShop, setActiveShop] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isHome = pathname === "/admin";
  const isPublic = pathname === "/";

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (user) => {
      if (user && user.email) {
        setAuthReady(true);
        if (user.email === "admin@jahid.com") {
          setUserRole("admin");
          setUserName("Admin");
        } else {
          const docSnap = await getDoc(doc(db, "users", user.email));
          if (docSnap.exists()) {
            setUserRole(docSnap.data().role);
            setUserName(docSnap.data().name);
          }
        }
      } else {
        if (pathname !== "/login" && pathname !== "/") router.push("/login");
      }
    });
    return () => unsub();
  }, [pathname, router]);

  // Last opened shop is used in sidebar links
  useEffect(() => {
    try { setActiveShop(localStorage.getItem("activeShop") || ""); } catch (e) {}
  }, [pathname]);

  const navGroups = [
    { title: "মূল / Main", links: [
      { name: "ড্যাশবোর্ড / Dashboard", href: "/admin", icon: LayoutDashboard },
      { name: "দৈনিক হিসাব / Daily Report", href: "/daily-report", icon: Wallet, adminOnly: true },
      { name: "পার্টি থেকে মাল / Purchase", href: "/purchase", icon: Factory, adminOnly: true },
    ]},
    { title: "দোকান / Shop", links: [
      { name: "বিক্রি / Sales", href: "/sales", icon: ShoppingCart, needsShop: true },
      { name: "দোকানের স্টক / Shop Stock", href: "/shop-inventory", icon: Package, needsShop: true },
      { name: "দোকানের হিসাব / Shop Account", href: "/shop-statement", icon: FileText, needsShop: true },
    ]},
    { title: "পার্টি ও স্যাম্পল / Party & Sample", links: [
      { name: "পার্টি / Party", href: "/buyer-statement", icon: Users },
      { name: "স্যাম্পল ট্র্যাকিং / Sample Tracking", href: "/samples", icon: Box },
    ]},
    { title: "ওয়্যারহাউস / Warehouse", links: [
      { name: "ওয়্যারহাউস / Warehouse", href: "/warehouse", icon: Warehouse },
      { name: "প্রোডাক্ট / Products", href: "/products", icon: Database },
      { name: "ক্যাটাগরি / Categories", href: "/categories", icon: Tags },
      { name: "একসাথে আপলোড / Bulk Upload", href: "/bulk-upload", icon: Upload },
    ]},
    { title: "সেটিংস / Settings", links: [
      { name: "কর্মী / Staff", href: "/staff", icon: UserCog },
    ]},
  ];
  const navLinks = navGroups.flatMap(g => g.links);

  if (pathname === "/login") {
    return (
      <html lang="en">
        <head>
          <title>Jahid Accessories | Garments Accessories — Mirpur &amp; Sadarghat, Dhaka</title>
          <meta name="description" content="Jahid Accessories — trusted garments accessories supplier in Bangladesh. Buttons, zippers, thread, labels and all kinds of accessories. Shops: Mirpur and Sadarghat, Dhaka. Phone: 01701665861" />
          <meta name="keywords" content="Jahid Accessories, garments accessories Bangladesh, button zipper thread label Dhaka, Mirpur Sadarghat" />
          <link rel="canonical" href="https://jahidaccessories.com/" />
          <link rel="icon" href="/icon.svg" type="image/svg+xml" />
          <link rel="apple-touch-icon" href="/icon.svg" />
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#1F2D5C" />
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content="Jahid Accessories" />
          <meta property="og:title" content="Jahid Accessories | Garments Accessories — Dhaka" />
          <meta property="og:description" content="Buttons, zippers, thread, labels and all kinds of garments accessories. Mirpur and Sadarghat, Dhaka. Phone: 01701665861" />
          <meta property="og:url" content="https://jahidaccessories.com/" />
          <meta property="og:image" content="https://jahidaccessories.com/logo.svg" />
          <meta name="twitter:card" content="summary_large_image" />
        </head>
        <body>
          {children}
        </body>
      </html>
    );
  }

  if (isPublic) {
    return (
      <html lang="en">
        <head>
          <title>Jahid Accessories | Garments Accessories — Mirpur &amp; Sadarghat, Dhaka</title>
          <meta name="description" content="Jahid Accessories — trusted garments accessories supplier in Bangladesh. Buttons, zippers, thread, labels and all kinds of accessories. Shops: Mirpur and Sadarghat, Dhaka. Phone: 01701665861" />
          <meta name="keywords" content="Jahid Accessories, garments accessories Bangladesh, button zipper thread label Dhaka, Mirpur Sadarghat" />
          <link rel="canonical" href="https://jahidaccessories.com/" />
          <link rel="icon" href="/icon.svg" type="image/svg+xml" />
          <link rel="apple-touch-icon" href="/icon.svg" />
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#1F2D5C" />
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content="Jahid Accessories" />
          <meta property="og:title" content="Jahid Accessories | Garments Accessories — Dhaka" />
          <meta property="og:description" content="Buttons, zippers, thread, labels and all kinds of garments accessories. Mirpur and Sadarghat, Dhaka. Phone: 01701665861" />
          <meta property="og:url" content="https://jahidaccessories.com/" />
          <meta property="og:image" content="https://jahidaccessories.com/logo.svg" />
          <meta name="twitter:card" content="summary_large_image" />
        </head>
        <body>
          {children}
        </body>
      </html>
    );
  }

  // Admin pages: show nothing until login is confirmed (no flash of admin UI/data)
  if (!authReady) {
    return (
      <html lang="en">
        <head>
          <title>Jahid Accessories — Admin</title>
          <meta name="robots" content="noindex, nofollow" />
          <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        </head>
        <body>
          <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F6F4EF]">
            <img src="/logo.svg" alt="Jahid Accessories" className="h-12 w-auto" />
            <p className="text-sm text-gray-500">লগইন যাচাই হচ্ছে… / Checking login…</p>
          </div>
        </body>
      </html>
    );
  }

  const pageTitle = navLinks.find(l => l.href === pathname)?.name || "Jahid Accessories";
  const bottomNav = [
    { name: "ড্যাশবোর্ড / Dashboard", href: "/admin", icon: LayoutDashboard },
    { name: "বিক্রি / Sales", href: "/sales", icon: ShoppingCart, needsShop: true },
    { name: "স্যাম্পল / Samples", href: "/samples", icon: Box },
    { name: "পার্টি / Party", href: "/buyer-statement", icon: Users },
  ];

  return (
    <html lang="en">
        <head>
          <title>Jahid Accessories | Garments Accessories — Mirpur &amp; Sadarghat, Dhaka</title>
          <meta name="description" content="Jahid Accessories — trusted garments accessories supplier in Bangladesh. Buttons, zippers, thread, labels and all kinds of accessories. Shops: Mirpur and Sadarghat, Dhaka. Phone: 01701665861" />
          <link rel="icon" href="/icon.svg" type="image/svg+xml" />
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#1F2D5C" />
          <meta name="robots" content="noindex, nofollow" />
        </head>
        <body>
        <div className="flex h-screen bg-[#F6F4EF] text-gray-800">
          {/* Mobile backdrop */}
          {isSidebarOpen && <div onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 bg-black/50 z-40 md:hidden" />}

          {/* Sidebar — all admin pages */}
          <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-brand-navy text-white flex flex-col transform ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0 transition-transform duration-300 shadow-xl`}>
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <img src="/logo-dark.svg" alt="Jahid Accessories" className="h-11 w-auto" />
              <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-1" aria-label="Close"><X size={24} /></button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
              {navGroups.map(group => (
                <div key={group.title}>
                  <p className="px-3 mb-1.5 text-[11px] font-bold tracking-widest text-[#C9A227]">{group.title}</p>
                  <div className="space-y-1">
                    {group.links.filter((link) => !link.adminOnly || userRole === "admin").map((link) => {
                      const Icon = link.icon;
                      const href = link.needsShop && activeShop ? `${link.href}?shop=${encodeURIComponent(activeShop)}` : link.href;
                      const active = pathname === link.href;
                      return (
                        <Link key={link.href} href={href} onClick={() => setIsSidebarOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[15px] transition ${active ? "bg-[#C9A227] text-brand-navy font-bold shadow" : "text-white/85 hover:bg-white/10"}`}>
                          <Icon size={20} className="shrink-0" />
                          <span className="flex-1 leading-tight">{link.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="border-t border-white/10 p-3 space-y-1">
              <Link href="/" className="flex items-center gap-3 px-3 py-2 rounded-xl text-white/70 hover:bg-white/10 text-sm"><Globe size={18} /> ওয়েবসাইট দেখুন / View Website</Link>
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="w-9 h-9 rounded-full bg-[#C9A227] text-brand-navy font-bold flex items-center justify-center">{(userName || "J").slice(0,1)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{userName || "…"}</p>
                  <p className="text-[11px] text-white/50">{userRole === "admin" ? "Owner/Admin" : userRole}</p>
                </div>
                <button onClick={() => auth.signOut().then(() => router.push("/login"))} className="p-2 rounded-lg text-red-300 hover:bg-white/10" aria-label="Logout"><LogOut size={20} /></button>
              </div>
            </div>
          </aside>

          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <header className="bg-white/90 backdrop-blur shadow-sm px-4 py-3 flex items-center gap-3">
              <button onClick={() => setIsSidebarOpen(true)} className="md:hidden p-1 -ml-1" aria-label="Menu"><Menu size={26} /></button>
              <img src="/logo.svg" alt="" className="h-8 w-auto md:hidden" />
              <h1 className="text-lg md:text-xl font-bold text-brand-navy flex-1 truncate">{pageTitle}</h1>
              <span className="hidden sm:block text-sm text-gray-500">{userName}{userRole ? ` (${userRole})` : ""}</span>
            </header>
            <main className="admin-main flex-1 overflow-y-auto p-3 pb-24 md:p-6 md:pb-6">
              {children}
              <footer className="text-center text-sm text-gray-500 py-6">
                Developed by <a href="https://sourceancode.com" target="_blank" rel="noreferrer" className="font-bold text-brand-navy hover:underline">SourceAnCode</a>
              </footer>
            </main>
          </div>

          {/* Mobile bottom navigation */}
          <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-brand-navy text-white shadow-[0_-2px_12px_rgba(0,0,0,0.25)]" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
            <div className="grid grid-cols-5">
              {bottomNav.map(link => {
                const Icon = link.icon;
                const href = link.needsShop && activeShop ? `${link.href}?shop=${encodeURIComponent(activeShop)}` : link.href;
                const active = pathname === link.href;
                return (
                  <Link key={link.href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "text-[#C9A227] font-bold" : "text-white/75"}`}>
                    <Icon size={22} />{link.name}
                  </Link>
                );
              })}
              <button onClick={() => setIsSidebarOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-white/75">
                <Menu size={22} />মেনু
              </button>
            </div>
          </nav>
        </div>
      </body>
    </html>
  );
}
