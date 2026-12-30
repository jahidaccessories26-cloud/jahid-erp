// @ts-nocheck
"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { db } from "../lib/firebase";
import { collection, getDocs } from "firebase/firestore";
import { Phone, Mail, MapPin, Store, MessageCircle, ShieldCheck, Package, Truck, Scissors } from "lucide-react";

const PHONE = "01701665861";
const EMAIL = "jahidaccessories26@gmail.com";
const ADDRESS = "M-2 Mayakatara, Dhaka-1100";

// Fallback category cards if Firestore returns none (cards, not photos)
const FALLBACK_CATEGORIES = [
  "Button", "Zipper", "Thread", "Label",
  "Elastic", "Lace", "Hook & Eye", "Buckle",
  "Ribbon", "Velcro", "Snap Button", "Drawstring",
];

export default function PublicHome() {
  const [categories, setCategories] = useState<string[]>(FALLBACK_CATEGORIES);
  const router = useRouter();
  const logoClicks = useRef({ count: 0, first: 0 });
  // 5 logo clicks within 3 seconds opens admin; a normal click stays home.
  const onLogoClick = (e: any) => {
    e.preventDefault();
    const now = Date.now();
    if (now - logoClicks.current.first > 3000) logoClicks.current = { count: 1, first: now };
    else logoClicks.current.count += 1;
    if (logoClicks.current.count >= 5) {
      logoClicks.current = { count: 0, first: 0 };
      router.push("/admin");
    }
  };

  useEffect(() => {
    // Only category names are read — never price/stock on the public page.
    // If rules deny access, the fallback cards simply stay.
    getDocs(collection(db, "categories"))
      .then((s) => {
        const names = s.docs.map((d) => d.data().name).filter(Boolean);
        if (names.length) setCategories(names);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-slate-800">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
          <a href="/" onClick={onLogoClick} className="flex items-center" aria-label="Jahid Accessories home">
            <img src="/logo.svg" alt="Jahid Accessories" className="h-11 md:h-14 w-auto" />
          </a>
          <nav className="hidden md:flex items-center gap-6 font-semibold text-[#1F2D5C]">
            <a href="#products" className="hover:text-[#C9A227]">Products</a>
            <a href="#about" className="hover:text-[#C9A227]">About Us</a>
            <a href="#shops" className="hover:text-[#C9A227]">Shops</a>
            <a href="#contact" className="hover:text-[#C9A227]">Contact</a>
          </nav>
          <a href={`tel:+88${PHONE}`} className="flex items-center gap-2 bg-[#1F2D5C] text-white font-bold px-4 py-2 rounded-full text-sm md:text-base">
            <Phone size={17} /> {PHONE}
          </a>
        </div>
      </header>

      <section className="bg-gradient-to-br from-[#16224A] via-[#1F2D5C] to-[#2C3E7A] text-white">
        <div className="max-w-6xl mx-auto px-4 py-14 md:py-20 text-center">
          <a href="/" onClick={onLogoClick} aria-label="Jahid Accessories home"><img src="/logo-dark.svg" alt="Jahid Accessories" className="h-20 md:h-28 w-auto mx-auto mb-6" /></a>
          <h1 className="text-3xl md:text-5xl font-extrabold leading-snug">
            Trusted Garments<br />Accessories in Dhaka
          </h1>
          <p className="mt-4 text-base md:text-xl text-white/85 max-w-2xl mx-auto leading-relaxed">
            Jahid Accessories — our shops are in Mirpur and Sadarghat. Buttons, zippers,
            thread, labels and all kinds of garments accessories, wholesale and retail.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={`https://wa.me/88${PHONE}`} target="_blank" rel="noreferrer"
               className="flex items-center gap-2 bg-[#25D366] text-white font-bold px-6 py-3 rounded-full text-base md:text-lg shadow-lg">
              <MessageCircle size={20} /> WhatsApp Us
            </a>
            <a href="#products" className="flex items-center gap-2 bg-[#C9A227] text-[#16224A] font-bold px-6 py-3 rounded-full text-base md:text-lg shadow-lg">
              <Package size={20} /> View Products
            </a>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left">
            {[
              { icon: ShieldCheck, t: "Quality Products", d: "Checked accessories, correct size and colour" },
              { icon: Store, t: "Two Shops", d: "Mirpur and Sadarghat — visit whichever is nearer" },
              { icon: Truck, t: "Nationwide Delivery", d: "Orders are sent anywhere in Bangladesh" },
            ].map((c) => (
              <div key={c.t} className="bg-white/10 border border-white/15 rounded-2xl p-4">
                <c.icon className="text-[#E3C565] mb-2" size={26} />
                <div className="font-bold text-lg">{c.t}</div>
                <div className="text-white/80 text-sm mt-1 leading-relaxed">{c.d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="products" className="max-w-6xl mx-auto px-4 py-14">
        <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C] text-center">Our Products</h2>
        <p className="text-center text-slate-600 mt-2 text-base md:text-lg">
          Call or WhatsApp for price and stock — <a className="font-bold text-[#1F2D5C]" href={`tel:+88${PHONE}`}>{PHONE}</a>
        </p>
        <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {categories.map((name) => (
            <a key={name} href={`https://wa.me/88${PHONE}?text=${encodeURIComponent("Hello, I want to know about " + name + ".")}`}
               target="_blank" rel="noreferrer"
               className="bg-white rounded-2xl border border-[#E7E0CC] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition p-5 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#1F2D5C] flex items-center justify-center">
                <Scissors className="text-[#E3C565]" size={26} />
              </div>
              <div className="mt-3 font-bold text-[#1F2D5C] text-base md:text-lg leading-snug">{name}</div>
              <div className="mt-1 text-sm text-[#C9A227] font-semibold">Ask on WhatsApp</div>
            </a>
          ))}
        </div>
      </section>

      <section id="about" className="bg-white border-y border-[#E7E0CC]">
        <div className="max-w-4xl mx-auto px-4 py-14 text-center">
          <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C]">About Us</h2>
          <p className="mt-4 text-base md:text-lg leading-relaxed text-slate-700">
            Jahid Accessories supplies accessories for the garments industry of Bangladesh.
            We have two shops in Dhaka, in Mirpur and Sadarghat. From small factories to large
            garments units — our job is to deliver quality products on time, as you need them.
          </p>
        </div>
      </section>

      <section id="shops" className="max-w-6xl mx-auto px-4 py-14">
        <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C] text-center">Our Shops</h2>
        <div className="mt-8 grid md:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {[
            { name: "Mirpur Shop", area: "Mirpur, Dhaka" },
            { name: "Sadarghat Shop", area: "Sadarghat, Dhaka" },
          ].map((s) => (
            <div key={s.name} className="bg-[#1F2D5C] text-white rounded-3xl p-6 shadow-lg">
              <Store className="text-[#E3C565]" size={32} />
              <div className="mt-3 text-2xl font-extrabold">{s.name}</div>
              <div className="text-white/80 mt-1 flex items-center gap-1"><MapPin size={16} /> {s.area}</div>
              <a href={`tel:+88${PHONE}`} className="mt-4 inline-flex items-center gap-2 bg-[#C9A227] text-[#16224A] font-bold px-5 py-2.5 rounded-full">
                <Phone size={17} /> {PHONE}
              </a>
            </div>
          ))}
        </div>
      </section>

      <section id="contact" className="bg-white border-t border-[#E7E0CC]">
        <div className="max-w-4xl mx-auto px-4 py-14 text-center">
          <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C]">Contact Us</h2>
          <div className="mt-8 grid sm:grid-cols-3 gap-4 text-left">
            <a href={`tel:+88${PHONE}`} className="bg-[#F7F5EF] rounded-2xl p-5 border border-[#E7E0CC]">
              <Phone className="text-[#C9A227]" size={26} />
              <div className="font-bold text-[#1F2D5C] mt-2">Phone / WhatsApp</div>
              <div className="text-slate-700 mt-1">{PHONE}</div>
            </a>
            <a href={`mailto:${EMAIL}`} className="bg-[#F7F5EF] rounded-2xl p-5 border border-[#E7E0CC] break-all">
              <Mail className="text-[#C9A227]" size={26} />
              <div className="font-bold text-[#1F2D5C] mt-2">Email</div>
              <div className="text-slate-700 mt-1">{EMAIL}</div>
            </a>
            <div className="bg-[#F7F5EF] rounded-2xl p-5 border border-[#E7E0CC]">
              <MapPin className="text-[#C9A227]" size={26} />
              <div className="font-bold text-[#1F2D5C] mt-2">Address</div>
              <div className="text-slate-700 mt-1">{ADDRESS}</div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#16224A] text-white">
        <div className="max-w-6xl mx-auto px-4 py-10 flex flex-col md:flex-row items-center justify-between gap-5">
          <a href="/" onClick={onLogoClick} aria-label="Jahid Accessories home"><img src="/logo-dark.svg" alt="Jahid Accessories" className="h-14 w-auto" /></a>
          <div className="text-center md:text-right text-white/80 text-sm leading-relaxed">
            <div>{ADDRESS} · {PHONE}</div>
            <div className="text-base md:text-lg font-semibold text-white mt-1"><a href={`mailto:${EMAIL}`} className="hover:underline">{EMAIL}</a> · jahidaccessories.com</div>
            <div className="mt-2">© {new Date().getFullYear()} Jahid Accessories</div>
            <div className="mt-2 text-base md:text-lg">Developed by <a href="https://sourceancode.com" target="_blank" rel="noreferrer" className="font-extrabold text-[#E3C565] hover:underline">SourceAnCode</a></div>
          </div>
        </div>
      </footer>

      <a href={`https://wa.me/88${PHONE}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"
         className="fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full bg-[#25D366] text-white shadow-xl flex items-center justify-center">
        <MessageCircle size={28} />
      </a>
    </div>
  );
}
