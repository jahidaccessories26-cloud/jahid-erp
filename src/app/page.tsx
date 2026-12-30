// @ts-nocheck
"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { db } from "../lib/firebase";
import { collection, getDocs } from "firebase/firestore";
import { Phone, Mail, MapPin, Store, MessageCircle, ShieldCheck, Package, Truck, Scissors } from "lucide-react";

const PHONE = "01701665861";
const EMAIL = "jahidaccessories26@gmail.com";
const ADDRESS = "M-2 Mayakatara, ঢাকা-১১০০";

// Firestore থেকে ক্যাটাগরি না এলে এই সাধারণ ধরনগুলো দেখানো হয় (ছবি নয়, কার্ড)
const FALLBACK_CATEGORIES = [
  "বোতাম (Button)", "জিপার (Zipper)", "সুতা (Thread)", "লেবেল (Label)",
  "ইলাস্টিক (Elastic)", "লেইস (Lace)", "হুক ও আই (Hook & Eye)", "বকলেস (Buckle)",
  "রিবন (Ribbon)", "ভেলক্রো (Velcro)", "স্ন্যাপ বোতাম (Snap Button)", "ড্রস্ট্রিং (Drawstring)",
];

export default function PublicHome() {
  const [categories, setCategories] = useState<string[]>(FALLBACK_CATEGORIES);

  useEffect(() => {
    // শুধু ক্যাটাগরির নাম পড়া হয় — দাম/স্টক কখনো পাবলিক পেজে নয়।
    // rules-এ অনুমতি না থাকলে নীরবে সাধারণ কার্ডই থাকবে।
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
          <Link href="/" className="flex items-center">
            <img src="/logo.svg" alt="Jahid Accessories" className="h-11 md:h-14 w-auto" />
          </Link>
          <nav className="hidden md:flex items-center gap-6 font-semibold text-[#1F2D5C]">
            <a href="#products" className="hover:text-[#C9A227]">পণ্য</a>
            <a href="#about" className="hover:text-[#C9A227]">আমাদের সম্পর্কে</a>
            <a href="#shops" className="hover:text-[#C9A227]">দোকান</a>
            <a href="#contact" className="hover:text-[#C9A227]">যোগাযোগ</a>
          </nav>
          <a href={`tel:+88${PHONE}`} className="flex items-center gap-2 bg-[#1F2D5C] text-white font-bold px-4 py-2 rounded-full text-sm md:text-base">
            <Phone size={17} /> {PHONE}
          </a>
        </div>
      </header>

      <section className="bg-gradient-to-br from-[#16224A] via-[#1F2D5C] to-[#2C3E7A] text-white">
        <div className="max-w-6xl mx-auto px-4 py-14 md:py-20 text-center">
          <img src="/logo-dark.svg" alt="Jahid Accessories" className="h-20 md:h-28 w-auto mx-auto mb-6" />
          <h1 className="text-3xl md:text-5xl font-extrabold leading-snug">
            গার্মেন্টস এক্সেসরিজের<br />বিশ্বস্ত ঠিকানা
          </h1>
          <p className="mt-4 text-base md:text-xl text-white/85 max-w-2xl mx-auto leading-relaxed">
            Jahid Accessories — মিরপুর ও সদরঘাটে আমাদের দোকান। বোতাম, জিপার, সুতা, লেবেলসহ
            সব ধরনের গার্মেন্টস এক্সেসরিজ পাইকারি ও খুচরায় পাবেন।
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={`https://wa.me/88${PHONE}`} target="_blank" rel="noreferrer"
               className="flex items-center gap-2 bg-[#25D366] text-white font-bold px-6 py-3 rounded-full text-base md:text-lg shadow-lg">
              <MessageCircle size={20} /> WhatsApp করুন
            </a>
            <a href="#products" className="flex items-center gap-2 bg-[#C9A227] text-[#16224A] font-bold px-6 py-3 rounded-full text-base md:text-lg shadow-lg">
              <Package size={20} /> পণ্য দেখুন
            </a>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left">
            {[
              { icon: ShieldCheck, t: "মানসম্মত পণ্য", d: "যাচাই করা এক্সেসরিজ, সঠিক মাপ ও রঙ" },
              { icon: Store, t: "দুইটি দোকান", d: "মিরপুর ও সদরঘাট — কাছে যেটা, সেখানেই আসুন" },
              { icon: Truck, t: "সারা দেশে সরবরাহ", d: "অর্ডার করলে বাংলাদেশের যেকোনো জায়গায় পাঠানো হয়" },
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
        <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C] text-center">আমাদের পণ্য</h2>
        <p className="text-center text-slate-600 mt-2 text-base md:text-lg">
          দাম ও স্টক জানতে কল বা WhatsApp করুন — <a className="font-bold text-[#1F2D5C]" href={`tel:+88${PHONE}`}>{PHONE}</a>
        </p>
        <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {categories.map((name) => (
            <a key={name} href={`https://wa.me/88${PHONE}?text=${encodeURIComponent("আসসালামু আলাইকুম, " + name + " সম্পর্কে জানতে চাই।")}`}
               target="_blank" rel="noreferrer"
               className="bg-white rounded-2xl border border-[#E7E0CC] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition p-5 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#1F2D5C] flex items-center justify-center">
                <Scissors className="text-[#E3C565]" size={26} />
              </div>
              <div className="mt-3 font-bold text-[#1F2D5C] text-base md:text-lg leading-snug">{name}</div>
              <div className="mt-1 text-sm text-[#C9A227] font-semibold">জানতে WhatsApp করুন</div>
            </a>
          ))}
        </div>
      </section>

      <section id="about" className="bg-white border-y border-[#E7E0CC]">
        <div className="max-w-4xl mx-auto px-4 py-14 text-center">
          <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C]">আমাদের সম্পর্কে</h2>
          <p className="mt-4 text-base md:text-lg leading-relaxed text-slate-700">
            Jahid Accessories বাংলাদেশের গার্মেন্টস শিল্পের জন্য এক্সেসরিজ সরবরাহ করে আসছে।
            ঢাকার মিরপুর ও সদরঘাটে আমাদের দুইটি দোকান রয়েছে। ছোট কারখানা থেকে বড় গার্মেন্টস —
            সবার প্রয়োজন অনুযায়ী মানসম্মত পণ্য সঠিক সময়ে পৌঁছে দেওয়াই আমাদের কাজ।
          </p>
        </div>
      </section>

      <section id="shops" className="max-w-6xl mx-auto px-4 py-14">
        <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C] text-center">আমাদের দোকান</h2>
        <div className="mt-8 grid md:grid-cols-2 gap-5 max-w-3xl mx-auto">
          {[
            { name: "মিরপুর দোকান", area: "Mirpur, Dhaka" },
            { name: "সদরঘাট দোকান", area: "Sadarghat, Dhaka" },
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
          <h2 className="text-2xl md:text-4xl font-extrabold text-[#1F2D5C]">যোগাযোগ করুন</h2>
          <div className="mt-8 grid sm:grid-cols-3 gap-4 text-left">
            <a href={`tel:+88${PHONE}`} className="bg-[#F7F5EF] rounded-2xl p-5 border border-[#E7E0CC]">
              <Phone className="text-[#C9A227]" size={26} />
              <div className="font-bold text-[#1F2D5C] mt-2">ফোন / WhatsApp</div>
              <div className="text-slate-700 mt-1">{PHONE}</div>
            </a>
            <a href={`mailto:${EMAIL}`} className="bg-[#F7F5EF] rounded-2xl p-5 border border-[#E7E0CC] break-all">
              <Mail className="text-[#C9A227]" size={26} />
              <div className="font-bold text-[#1F2D5C] mt-2">ইমেইল</div>
              <div className="text-slate-700 mt-1">{EMAIL}</div>
            </a>
            <div className="bg-[#F7F5EF] rounded-2xl p-5 border border-[#E7E0CC]">
              <MapPin className="text-[#C9A227]" size={26} />
              <div className="font-bold text-[#1F2D5C] mt-2">ঠিকানা</div>
              <div className="text-slate-700 mt-1">{ADDRESS}</div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#16224A] text-white">
        <div className="max-w-6xl mx-auto px-4 py-10 flex flex-col md:flex-row items-center justify-between gap-5">
          <img src="/logo-dark.svg" alt="Jahid Accessories" className="h-14 w-auto" />
          <div className="text-center md:text-right text-white/80 text-sm leading-relaxed">
            <div>{ADDRESS} · {PHONE}</div>
            <div>{EMAIL} · jahidaccessories.com</div>
            <div className="mt-2">© {new Date().getFullYear()} Jahid Accessories</div>
          </div>
        </div>
        <div className="border-t border-white/10 py-3 text-center">
          <Link href="/login" className="text-white/50 text-xs hover:text-white">Admin Login</Link>
        </div>
      </footer>

      <a href={`https://wa.me/88${PHONE}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"
         className="fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full bg-[#25D366] text-white shadow-xl flex items-center justify-center">
        <MessageCircle size={28} />
      </a>
    </div>
  );
}
