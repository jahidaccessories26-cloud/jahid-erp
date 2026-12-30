// @ts-nocheck
"use client";
import { useState, useEffect, useRef } from "react";
import { db, auth } from "../../lib/firebase";
import { addPdfFooter } from "../../lib/pdfFooter";
import {
  collection, onSnapshot, query, orderBy, doc, updateDoc, addDoc,
  increment, getDoc, setDoc, deleteDoc, runTransaction,
} from "firebase/firestore";
import { Package, Search, Edit, X, PlusCircle, ShoppingCart, Trash2, Factory, History, User, Filter, Calendar, Check, ChevronUp, ChevronDown, Download } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ( 232.89999999999998) 
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export default function WarehousePage() {
  const [products, setProducts] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [dbCategories, setDbCategories] = useState<any[]>([]);

  // 
  const [cart, setCart] = useState<any[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedShop, setSelectedShop] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // 
  const [historyShopFilter, setHistoryShopFilter] = useState("All");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");

  // 
  const [currentUserName, setCurrentUserName] = useState("Admin");

  // 
  const [showProdModal, setShowProdModal] = useState(false);
  const [prodData, setProdData] = useState({ productName: "", category: "", size: "", color: "", qty: "", costPrice: "" });

  // 
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestionRef = useRef<HTMLDivElement>(null);

  // ()
  const [showEditModal, setShowEditModal] = useState(false);
  const [editData, setEditData] = useState({ productId: "", varIndex: -1, newStock: 0, newPrice: 0 });

  // / ( )
  const [showLogEditModal, setShowLogEditModal] = useState(false);
  const [editLogData, setEditLogData] = useState({ logId: "", newQty: 0, newTotalPrice: 0, oldQty: 0, shop: "", productName: "", size: "", color: "", type: "" });

  const [message, setMessage] = useState("");

  useEffect(() => {
    const unsubAuth = auth.onAuthStateChanged(async (user) => {
      if (user && user.email) {
        if (user.email === "admin@jahid.com") {
          setCurrentUserName("Admin (Jahid)");
        } else {
          const docSnap = await getDoc(doc(db, "users", user.email));
          if (docSnap.exists()) {
            setCurrentUserName(`${docSnap.data().name || user.email} (${docSnap.data().role})`);
          }
        }
      }
    });

    const unsubProducts = onSnapshot(query(collection(db, "products"), orderBy("createdAt", "desc")), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubCategories = onSnapshot(query(collection(db, "categories")), (snapshot) => {
      setDbCategories(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubShops = onSnapshot(query(collection(db, "shops")), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setShops(data);
      if (data.length > 0 && !selectedShop) setSelectedShop(data[0].name);
    });

    const unsubTransfers = onSnapshot(query(collection(db, "stock_logs"), orderBy("createdAt", "desc")), (snapshot) => {
      const allLogs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTransfers(allLogs.filter((log: any) => log.type === "Warehouse Transfer" || log.type === "Production Inward"));
    });

    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(event.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      unsubAuth(); unsubProducts(); unsubCategories(); unsubShops(); unsubTransfers();
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [selectedShop]);

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const allCategories = Array.from(new Set([...dbCategories.map(c => c.name), ...products.map(p => p.category)])).filter(Boolean);
  const uniqueProductNames = Array.from(new Set(products.map(p => p.name)));
  const filteredSuggestions = uniqueProductNames.filter(name => name.toLowerCase().includes(prodData.productName.toLowerCase()));

  const filteredHistory = transfers.filter(t => {
    const matchShop = historyShopFilter === "All" || t.shop === historyShopFilter;
    let matchDate = true;
    if (t.createdAt) {
      const logDate = t.createdAt.split('T')[0];
      if (historyStartDate && logDate < historyStartDate) matchDate = false;
      if (historyEndDate && logDate > historyEndDate) matchDate = false;
    } else {
      matchDate = false;
    }
    return matchShop && matchDate;
  });

  const totalPcs = cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);

  const downloadPDF = async () => {
    if (filteredHistory.length === 0) {
      alert("No data to download!");
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("786 Jahid Accessories - Warehouse Report", 14, 15);
    doc.setFontSize(10);
    doc.text(`Shop: ${historyShopFilter === "All" ? "All Shops" : historyShopFilter}`, 14, 22);
    doc.text(`Date: ${historyStartDate || "Start"} to ${historyEndDate || "Today"}`, 14, 28);

    const tableData = filteredHistory.map(log => [
      new Date(log.createdAt).toLocaleDateString(),
      log.productName,
      `${log.size}/${log.color}`,
      log.quantity,
      `Tk ${log.totalPrice || 0}`,
      log.shop,
      log.transferredBy || "System"
    ]);

    autoTable(doc, {
      head: [['Date', 'Product', 'Size/Color', 'Quantity', 'Total Price', 'Destination', 'By']],
      body: tableData,
      startY: 35,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [31, 45, 92] },
    });

    addPdfFooter(doc);
    const pdfBlob = doc.output('blob');
    const file = new File([pdfBlob], `Warehouse_Report_${Date.now()}.pdf`, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Warehouse Report',
          text: 'Here is the warehouse stock report from 786 Jahid Accessories.',
        });
      } catch (error) { console.log('Share canceled or failed', error); }
    } else {
      addPdfFooter(doc);
      doc.save(`Warehouse_Report_${Date.now()}.pdf`);
    }
  };

  const addToCart = (product: any, varIndex: number) => {
    const variation = product.variations[varIndex];
    const existingIndex = cart.findIndex(c => c.productId === product.id && c.varIndex === varIndex);
    if (existingIndex >= 0) {
      const newCart = [...cart];
      newCart[existingIndex].qty = Number(newCart[existingIndex].qty) + 1;
      setCart(newCart);
    } else {
      setCart([...cart, { productId: product.id, varIndex, name: product.name, size: variation.size, color: variation.color, qty: "1", maxStock: variation.stock, costPrice: variation.costPrice || 0 }]);
    }
    setMessage(`Success: ${product.name} added to cart!`);
    setTimeout(() => setMessage(""), 2000);
  };

  const updateCartQty = (index: number, qty: string) => {
    const newCart = [...cart];
    newCart[index].qty = qty;
    setCart(newCart);
  };

  const confirmCartQty = (index: number) => {
    const item = cart[index];
    const qty = Number(item.qty);
    if (qty <= 0) {
      alert("Quantity must be more than 0!");
      updateCartQty(index, "1");
    } else if (qty > item.maxStock) {
      alert(`You can give maximum ${item.maxStock} pcs!`);
      updateCartQty(index, String(item.maxStock));
    }
  };

  const removeFromCart = (index: number) => setCart(cart.filter((_, i) => i !== index));

  // ✅ (atomic): , । ।
  const handleBulkTransfer = async () => {
    if (cart.length === 0 || !selectedShop) { setMessage("Error: No item in cart or no shop selected!"); return; }
    const invalidItem = cart.find(item => Number(item.qty) <= 0);
    if (invalidItem) { setMessage(`Error: Enter correct quantity for ${invalidItem.name}!`); return; }

    try {
      await runTransaction(db, async (transaction) => {
        // . ( )
        const prodIds = Array.from(new Set(cart.map(c => c.productId)));
        const work: any = {};
        for (const id of prodIds) {
          const snap = await transaction.get(doc(db, "products", id));
          if (!snap.exists()) throw new Error("One product not found!");
          const data: any = snap.data();
          work[id] = { ...data, variations: (data.variations || []).map((v: any) => ({ ...v })) };
        }

        const lines: any[] = [];
        for (const item of cart) {
          const qty = Number(item.qty);
          const product = work[item.productId];
          const vi = product.variations.findIndex((v: any) => v.size === item.size && v.color === item.color);
          if (vi < 0) throw new Error(`${item.name} (${item.size}/${item.color}) not found!`);
          const variation = product.variations[vi];
          const have = Number(variation.stock || 0);
          if (have < qty) throw new Error(`${item.name} (${item.size}/${item.color}) does not have enough stock! Only ${have} pcs available.`);
          variation.stock = round3(have - qty);

          const shopInvId = `${selectedShop}_${item.productId}_${variation.size}_${variation.color}`.replace(/\s+/g, "_");
          const shopInvRef = doc(db, "shop_inventories", shopInvId);
          const shopInvSnap = await transaction.get(shopInvRef);
          lines.push({ item, qty, product, variation, shopInvRef, shopInvSnap });
        }

        // . 
        for (const id of prodIds) {
          transaction.update(doc(db, "products", id), { variations: work[id].variations });
        }
        const now = new Date().toISOString();
        for (const l of lines) {
          if (l.shopInvSnap.exists()) {
            transaction.update(l.shopInvRef, { stock: round3(Number(l.shopInvSnap.data().stock || 0) + l.qty) });
          } else {
            transaction.set(l.shopInvRef, {
              shop: selectedShop, productName: l.product.name, category: l.product.category || "",
              size: l.variation.size, color: l.variation.color, stock: l.qty, costPrice: l.variation.costPrice || 0
            });
          }
          transaction.set(doc(collection(db, "stock_logs")), {
            shop: selectedShop,
            productId: l.item.productId,
            productName: l.product.name,
            size: l.variation.size,
            color: l.variation.color,
            quantity: l.qty,
            totalPrice: l.qty * (l.variation.costPrice || 0),
            type: "Warehouse Transfer",
            transferredBy: currentUserName,
            date: now,
            createdAt: now
          });
        }
      });
      setMessage(`Success: ${cart.length} items sent to ${selectedShop}! Warehouse stock decreased, shop stock increased.`);
      setCart([]);
      setCartOpen(false);
    } catch (error: any) {
      console.error(error);
      setMessage(`Error: ${error?.message || "Transfer to shop failed!"}`);
    }
  };

  const handleProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    const { productName, category, size, color, qty, costPrice } = prodData;
    const numQty = Number(qty);
    const numCost = Number(costPrice) || 0;

    if (!productName || !category || !size || !color || numQty <= 0) { setMessage("Error: Enter all information correctly!"); return; }

    try {
      let existingProduct = products.find(p => p.name.toLowerCase() === productName.toLowerCase() && p.category === category);
      let productId: string;

      if (existingProduct) {
        productId = existingProduct.id;
        let updatedVariations = [...(existingProduct.variations || [])];
        const existingIndex = updatedVariations.findIndex(v => v.size === size && v.color === color);
        if (existingIndex >= 0) {
          updatedVariations[existingIndex].stock = round3(Number(updatedVariations[existingIndex].stock || 0) + numQty);
          if (numCost > 0) updatedVariations[existingIndex].costPrice = numCost;
        } else {
          updatedVariations.push({ size, color, stock: numQty, costPrice: numCost });
        }
        await updateDoc(doc(db, "products", existingProduct.id), { variations: updatedVariations });
      } else {
        const newProdRef = await addDoc(collection(db, "products"), {
          name: productName, category: category,
          variations: [{ size, color, stock: numQty, costPrice: numCost }],
          createdAt: new Date().toISOString()
        });
        productId = newProdRef.id;
      }

      await addDoc(collection(db, "stock_logs"), {
        productId: productId,                  // ✅ future-proof edit/delete
        shop: "Warehouse", productName, size, color,
        quantity: numQty, totalPrice: numQty * numCost, type: "Production Inward",
        transferredBy: currentUserName,
        date: new Date().toISOString(), createdAt: new Date().toISOString()
      });

      setMessage(`Success: ${numQty} pcs of ${productName} added!`);
      setShowProdModal(false);
      setProdData({ productName: "", category: "", size: "", color: "", qty: "", costPrice: "" });
    } catch (error) { setMessage("Failed to add production!"); }
  };

  // / 
  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { productId, varIndex, newStock, newPrice } = editData;
    const product = products.find(p => p.id === productId);
    if (!product) return;

    try {
      const updatedVariations = [...product.variations];
      updatedVariations[varIndex].stock = Number(newStock);
      updatedVariations[varIndex].costPrice = Number(newPrice);
      await updateDoc(doc(db, "products", productId), { variations: updatedVariations });
      setMessage("Success: Stock and cost price updated!");
      setShowEditModal(false);
    } catch (error) { setMessage("Failed to update!"); }
  };

  // ------------------------------------------------------------------
  // : (productId , fallback)
  // ------------------------------------------------------------------
  const resolveProductInTransaction = async (transaction: any, logData: any) => {
    let productRef: any = null;
    let product: any = null;

    if (logData.productId) {
      productRef = doc(db, "products", logData.productId);
      const snap = await transaction.get(productRef);
      if (snap.exists()) product = { id: snap.id, ...snap.data() };
    }

    if (!product) {
      // Fallback: state name + size + color 
      const found = products.find(p =>
        p.name === logData.productName &&
        (p.variations || []).some((v: any) => v.size === logData.size && v.color === logData.color)
      );
      if (found) {
        productRef = doc(db, "products", found.id);
        const snap = await transaction.get(productRef);
        if (snap.exists()) product = { id: snap.id, ...snap.data() };
      }
    }

    return { product, productRef };
  };

  // ------------------------------------------------------------------
  // EDIT history log (atomic: , )
  // ------------------------------------------------------------------
  const handleLogEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { logId, newQty, newTotalPrice } = editLogData;

    if (newQty <= 0) {
      alert("Quantity must be more than 0!");
      return;
    }

    try {
      await runTransaction(db, async (transaction) => {
        // . 
        const logRef = doc(db, "stock_logs", logId);
        const logSnap = await transaction.get(logRef);
        if (!logSnap.exists()) throw new Error("Transaction not found!");
        const logData: any = logSnap.data();

        const diffQty = Number(newQty) - Number(logData.quantity); // + = , - = 

        const { product, productRef } = await resolveProductInTransaction(transaction, logData);
        if (!product) throw new Error("Product not found!");

        const variations = (product.variations || []).map((v: any) => ({ ...v }));
        const varIndex = variations.findIndex((v: any) => v.size === logData.size && v.color === logData.color);
        if (varIndex < 0) throw new Error("Size/Color not found!");

        let shopInvRef: any = null;
        let shopInvSnap: any = null;
        if (logData.type === "Warehouse Transfer") {
          const shopInvId = `${logData.shop}_${product.id}_${logData.size}_${logData.color}`.replace(/\s+/g, "_");
          shopInvRef = doc(db, "shop_inventories", shopInvId);
          shopInvSnap = await transaction.get(shopInvRef);
        }

        // . 
        const whCurrent = Number(variations[varIndex].stock || 0);
        let newShopStock = 0;

        if (logData.type === "Warehouse Transfer") {
          // : diff>0 , diff<0 
          const newWhStock = round3(whCurrent - diffQty);
          if (newWhStock < 0) throw new Error(`Warehouse now has only ${whCurrent} pcs, so quantity cannot be increased this much.`);
          variations[varIndex].stock = newWhStock;

          // : diff>0 , diff<0 ( )
          const shopCurrent = shopInvSnap.exists() ? Number(shopInvSnap.data().stock || 0) : 0;
          newShopStock = round3(shopCurrent + diffQty);
          if (newShopStock < 0) throw new Error(`Shop now has only ${shopCurrent} pcs (the rest is sold). So quantity cannot be reduced this much.`);
        } else if (logData.type === "Production Inward") {
          // : diff>0 , diff<0 
          const newWhStock = round3(whCurrent + diffQty);
          if (newWhStock < 0) throw new Error(`Warehouse now has only ${whCurrent} pcs (the rest has gone to shop). So quantity cannot be reduced this much.`);
          variations[varIndex].stock = newWhStock;
        }

        // . 
        transaction.update(productRef, { variations });

        if (logData.type === "Warehouse Transfer") {
          if (shopInvSnap.exists()) {
            transaction.update(shopInvRef, { stock: newShopStock });
          } else if (diffQty > 0) {
            transaction.set(shopInvRef, {
              shop: logData.shop,
              productName: logData.productName,
              category: product.category || "",
              size: logData.size,
              color: logData.color,
              stock: newShopStock,
              costPrice: variations[varIndex].costPrice || 0,
            });
          }
        }

        transaction.update(logRef, {
          quantity: Number(newQty),
          totalPrice: Number(newTotalPrice),
        });
      });

      setMessage("Success: Transaction updated successfully!");
      setShowLogEditModal(false);
    } catch (error: any) {
      console.error(error);
      setMessage(`Error: ${error?.message || "Failed to update!"}`);
    }
  };

  // ------------------------------------------------------------------
  // DELETE history log (atomic: , )
  // ------------------------------------------------------------------
  const handleLogDelete = async () => {
    if (!confirm("Are you sure you want to delete this transaction? (Stock will go back to previous state)")) return;

    const { logId } = editLogData;

    try {
      await runTransaction(db, async (transaction) => {
        // . 
        const logRef = doc(db, "stock_logs", logId);
        const logSnap = await transaction.get(logRef);
        if (!logSnap.exists()) throw new Error("Transaction not found!");
        const logData: any = logSnap.data();
        const qty = Number(logData.quantity);

        const { product, productRef } = await resolveProductInTransaction(transaction, logData);
        if (!product) throw new Error("Product not found!");

        const variations = (product.variations || []).map((v: any) => ({ ...v }));
        const varIndex = variations.findIndex((v: any) => v.size === logData.size && v.color === logData.color);
        if (varIndex < 0) throw new Error("Size/Color not found!");
        const whCurrent = Number(variations[varIndex].stock || 0);

        if (logData.type === "Warehouse Transfer") {
          const shopInvId = `${logData.shop}_${product.id}_${logData.size}_${logData.color}`.replace(/\s+/g, "_");
          const shopInvRef = doc(db, "shop_inventories", shopInvId);
          const shopInvSnap = await transaction.get(shopInvRef);

          // . : ( )
          const shopCurrent = shopInvSnap.exists() ? Number(shopInvSnap.data().stock || 0) : 0;
          if (shopCurrent < qty) {
            throw new Error(`Shop now has only ${shopCurrent} pcs (the rest is sold). So this transfer cannot be deleted.`);
          }

          // . 
          variations[varIndex].stock = round3(whCurrent + qty);
          transaction.update(productRef, { variations });
          transaction.update(shopInvRef, { stock: round3(shopCurrent - qty) });
        } else if (logData.type === "Production Inward") {
          // . : 
          if (whCurrent < qty) {
            throw new Error(`Warehouse now has only ${whCurrent} pcs (the rest has gone to shop). So this entry cannot be deleted.`);
          }

          // . 
          variations[varIndex].stock = round3(whCurrent - qty);
          transaction.update(productRef, { variations });
        }

        transaction.delete(logRef);
      });

      setMessage("Success: Transaction deleted!");
      setShowLogEditModal(false);
    } catch (error: any) {
      console.error(error);
      setMessage(`Error: ${error?.message || "Failed to delete!"}`);
    }
  };

  const sentTo = (name: string) => transfers.filter((t: any) => t.type === "Warehouse Transfer" && t.shop === name);
  const sentPcs = (name: string) => sentTo(name).reduce((a: number, t: any) => a + Number(t.quantity || 0), 0);
  const sentValue = (name: string) => sentTo(name).reduce((a: number, t: any) => a + Number(t.totalPrice || 0), 0);

  return (
    <div className={`max-w-6xl mx-auto ${cart.length > 0 ? "pb-24" : "pb-6"}`}>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-brand-navy">ওয়্যারহাউস / Warehouse</h2>
        <button onClick={() => { setProdData({ productName: "", category: "", size: "", color: "", qty: "", costPrice: "" }); setShowProdModal(true); }} className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1">
          <Factory size={16} /> Add Production
        </button>
      </div>

      {message && <div className={`p-3 mb-4 rounded-lg font-medium text-sm ${message.includes("Error") ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>{message}</div>}

      <div className="bg-white border border-[#E8E1CF] rounded-xl p-3 mb-4 text-sm">
        <p className="font-bold text-brand-navy mb-1">মাল পাঠানো / Send Goods to Shop</p>
        <p className="text-gray-600">1. নিচের তালিকা থেকে প্রোডাক্টে <b>+</b> চাপ দিন &nbsp; 2. পরিমাণ লিখুন &nbsp; 3. দোকান বেছে <b>মাল পাঠান</b> চাপ দিন। ওয়্যারহাউস স্টক কমবে, দোকানের স্টক বাড়বে।</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {shops.map((sh: any) => (
            <div key={sh.id} className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-500">ওয়্যারহাউস → {sh.name}</p>
              <p className="font-bold text-brand-navy">{sentPcs(sh.name)} pcs · ৳{Math.round(sentValue(sh.name)).toLocaleString("en-IN")}</p>
              <p className="text-xs text-gray-500">মোট পাঠানো / Total sent</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
        <div className="p-3 border-b bg-gray-50 flex flex-col gap-3">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-gray-700 text-sm flex items-center gap-2"><History size={16} /> মাল পাঠানোর হিসাব / Goods Sent History</h3>
            <button onClick={downloadPDF} className="bg-brand-navy text-white text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-brand-navy/90">
              <Download size={14} /> PDF / Share
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-2">
            <select className="text-xs font-medium outline-none bg-white border rounded-lg px-2 py-1.5 flex-1" value={historyShopFilter} onChange={(e) => setHistoryShopFilter(e.target.value)}>
              <option value="All">সব দোকান / All Shops</option>
              {shops.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <div className="flex items-center gap-1 bg-white border rounded-lg px-2 py-1 flex-1">
              <span className="text-[10px] text-gray-500 font-bold">From</span>
              <input type="date" className="text-xs outline-none bg-transparent w-full" value={historyStartDate} onChange={(e) => setHistoryStartDate(e.target.value)} />
            </div>
            <div className="flex items-center gap-1 bg-white border rounded-lg px-2 py-1 flex-1">
              <span className="text-[10px] text-gray-500 font-bold">To</span>
              <input type="date" className="text-xs outline-none bg-transparent w-full" value={historyEndDate} onChange={(e) => setHistoryEndDate(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="p-3 bg-gray-50 space-y-2 max-h-80 overflow-y-auto">
          {filteredHistory.length === 0 && <div className="text-center py-4 text-gray-500 text-sm">No transactions.</div>}
          {filteredHistory.map(log => (
            <div key={log.id} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex flex-col gap-2 relative">

              <div className="absolute top-2 right-2 flex gap-1">
                <button
                  onClick={() => {
                    setEditLogData({
                      logId: log.id,
                      newQty: log.quantity,
                      newTotalPrice: log.totalPrice || 0,
                      oldQty: log.quantity,
                      shop: log.shop,
                      productName: log.productName,
                      size: log.size,
                      color: log.color,
                      type: log.type
                    });
                    setShowLogEditModal(true);
                  }}
                  className="text-blue-500 bg-blue-50 hover:bg-blue-100 p-1.5 rounded-md"
                >
                  <Edit size={14} />
                </button>
              </div>

              <div className="flex justify-between items-start border-b pb-2 pr-8">
                <div>
                  <span className="font-bold text-brand-navy text-sm">{log.productName}</span>
                  <span className="text-[11px] text-gray-500 block">{log.size}/{log.color}</span>
                </div>
                <div className="text-right">
                  <span className={`font-bold text-sm ${log.type === "Warehouse Transfer" ? "text-red-600" : "text-green-600"}`}>
                    {log.type === "Warehouse Transfer" ? "-" : "+"}{log.quantity} pcs
                  </span>
                  <span className="text-[11px] text-gray-600 block font-bold">Tk {log.totalPrice || 0}</span>
                </div>
              </div>
              <div className="flex justify-between items-center text-[11px] text-gray-600">
                <div className="flex flex-col">
                  <span className="font-medium text-gray-800">Date: {new Date(log.createdAt).toLocaleDateString()}</span>
                  <span>By: {log.transferredBy || "System"}</span>
                </div>
                <div className="text-right">
                  <span className="bg-gray-100 px-2 py-1 rounded font-medium">{log.type === "Warehouse Transfer" ? `ওয়্যারহাউস → ${log.shop}` : log.shop}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-200 mb-4 flex items-center gap-2">
        <Search size={18} className="text-gray-400 ml-2" />
        <input type="text" placeholder="Search product..." className="w-full bg-transparent outline-none text-sm py-1" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {filteredProducts.map((product) => (
          <div key={product.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col">
            <div className="flex items-center gap-2 mb-3 border-b pb-2">
              <div className="bg-brand-navy/10 p-1.5 rounded-lg"><Package className="text-brand-navy" size={20} /></div>
              <div>
                <h3 className="text-base font-bold text-brand-navy">{product.name}</h3>
                <span className="text-xs font-semibold bg-gray-200 text-gray-700 px-2 py-0.5 rounded">{product.category}</span>
              </div>
            </div>

            <div className="flex-1 overflow-x-auto">
              <table className="w-full text-sm text-left mb-3">
                <thead className="text-xs text-gray-500 uppercase bg-gray-50">
                  <tr><th className="px-2 py-2">Size/Color</th><th className="px-2 py-2 text-right">স্টক / Stock</th><th className="px-2 py-2 text-center">কাজ / Action</th></tr>
                </thead>
                <tbody>
                  {product.variations.map((v: any, i: number) => (
                    <tr key={i} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="px-2 py-3 font-medium">
                        {v.size} / {v.color}
                        <div className="text-[11px] text-gray-500 font-bold">Tk {v.costPrice || 0}</div>
                      </td>
                      <td className="px-2 py-3 text-right font-bold text-brand-navy">{v.stock}</td>
                      <td className="px-2 py-3 text-center flex justify-center gap-2">
                        <button onClick={() => { setEditData({ productId: product.id, varIndex: i, newStock: v.stock, newPrice: v.costPrice }); setShowEditModal(true); }} className="bg-gray-100 text-gray-600 p-2 rounded-lg hover:bg-gray-200 transition"><Edit size={18} /></button>
                        <button onClick={() => addToCart(product, i)} className="bg-blue-50 text-blue-600 p-2 rounded-lg hover:bg-blue-100 transition"><PlusCircle size={18} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {cart.length > 0 && (
        <>
          {cartOpen && (
            <div onClick={() => setCartOpen(false)} className="fixed inset-0 bg-black/40 z-40 md:hidden" />
          )}

          <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t-2 border-brand-navy shadow-2xl transition-all duration-300">
            <div className="flex items-center justify-between px-3 md:px-4 py-2 bg-brand-navy text-white">
              <button onClick={() => setCartOpen(!cartOpen)} className="flex items-center gap-2 flex-1 text-left">
                <ShoppingCart size={20} />
                <div>
                  <p className="font-bold text-sm">{cart.length} items • {totalPcs} pcs</p>
                  <p className="text-[11px] text-white/70">Tap to {cartOpen ? "collapse" : "view"} cart</p>
                </div>
              </button>
              <button onClick={() => setCartOpen(!cartOpen)} className="p-2 rounded-lg hover:bg-white/10">
                {cartOpen ? <ChevronDown size={22} /> : <ChevronUp size={22} />}
              </button>
            </div>

            {cartOpen && (
              <div className="overflow-y-auto max-h-[70vh] px-3 md:px-4 py-3">
                <div className="space-y-2 mb-3">
                  {cart.map((item, i) => (
                    <div key={i} className="bg-gray-50 border rounded-lg p-2 flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-brand-navy text-sm truncate">{item.name}</p>
                        <p className="text-[11px] text-gray-500">{item.size}/{item.color} • Tk {item.costPrice}</p>
                      </div>
                      <input
                        type="number"
                        min="1"
                        max={item.maxStock}
                        className="w-16 md:w-20 border p-1.5 rounded-lg text-center font-bold text-sm"
                        value={item.qty}
                        onChange={(e) => updateCartQty(i, e.target.value)}
                        onBlur={() => confirmCartQty(i)}
                      />
                      <button onClick={() => removeFromCart(i)} className="text-red-500 hover:bg-red-50 p-2 rounded-lg">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 pb-2">
                  <select className="border-2 border-gray-300 p-3 rounded-lg text-sm font-medium w-full" value={selectedShop} onChange={(e) => setSelectedShop(e.target.value)}>
                    {shops.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { if (confirm("Remove all items from cart?")) { setCart([]); setCartOpen(false); } }}
                      className="flex-1 border-2 border-red-500 text-red-500 py-3 rounded-lg font-medium text-sm hover:bg-red-50"
                    >
                      Clear All
                    </button>
                    <button onClick={handleBulkTransfer} className="flex-[2] bg-brand-navy text-white py-3 rounded-lg font-bold text-sm hover:bg-brand-navy/90">
                      Transfer to Shop
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {showProdModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl shadow-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-brand-navy mb-4">Add New Production</h3>
            <form onSubmit={handleProduction} className="space-y-3">
              <div className="relative" ref={suggestionRef}>
                <label className="block text-xs font-medium mb-1">Product Name (Type New or Old)</label>
                <input required placeholder="e.g. Cotton Tube" className="w-full border p-2 rounded-lg text-sm" value={prodData.productName} onChange={(e) => { setProdData({ ...prodData, productName: e.target.value }); setShowSuggestions(true); }} onFocus={() => setShowSuggestions(true)} />
                {showSuggestions && prodData.productName && filteredSuggestions.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-32 overflow-y-auto">
                    {filteredSuggestions.map(name => (
                      <div key={name} className="p-2 text-sm hover:bg-blue-50 cursor-pointer" onClick={() => { setProdData({ ...prodData, productName: name }); setShowSuggestions(false); }}>{name}</div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">ক্যাটাগরি / Category</label>
                <select required className="w-full border p-2 rounded-lg text-sm" value={prodData.category} onChange={(e) => setProdData({ ...prodData, category: e.target.value })}>
                  <option value="" disabled>-- Select Category --</option>
                  {allCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="block text-xs font-medium mb-1">সাইজ / Size</label><input required placeholder="e.g. 5 MM" className="w-full border p-2 rounded-lg text-sm" value={prodData.size} onChange={(e) => setProdData({ ...prodData, size: e.target.value })} /></div>
                <div><label className="block text-xs font-medium mb-1">রঙ / Color</label><input required placeholder="e.g. Black" className="w-full border p-2 rounded-lg text-sm" value={prodData.color} onChange={(e) => setProdData({ ...prodData, color: e.target.value })} /></div>
              </div>
              <div><label className="block text-xs font-medium mb-1">Production Quantity (pcs)</label><input required type="number" min="0" step="any" className="w-full border p-2 rounded-lg text-sm font-bold" value={prodData.qty} onChange={(e) => setProdData({ ...prodData, qty: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Cost Price (Tk)</label><input type="number" min="0" step="any" className="w-full border p-2 rounded-lg text-sm" value={prodData.costPrice} onChange={(e) => setProdData({ ...prodData, costPrice: e.target.value })} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowProdModal(false)} className="px-4 py-2 border rounded-lg text-sm">বাতিল / Cancel</button>
                <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">Add to Stock</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* () */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl shadow-2xl w-full max-w-sm">
            <h3 className="text-lg font-bold text-brand-navy mb-4">ঠিক করুন / Edit Warehouse Stock</h3>
            <form onSubmit={handleEdit} className="space-y-3">
              <div><label className="block text-xs font-medium mb-1">New Stock</label><input required type="number" min="0" step="any" className="w-full border p-2 rounded-lg font-bold" value={editData.newStock} onChange={(e) => setEditData({ ...editData, newStock: Number(e.target.value) })} /></div>
              <div><label className="block text-xs font-medium mb-1">Cost Price (Tk)</label><input required type="number" min="0" step="any" className="w-full border p-2 rounded-lg font-bold" value={editData.newPrice} onChange={(e) => setEditData({ ...editData, newPrice: Number(e.target.value) })} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 border rounded-lg text-sm">বাতিল / Cancel</button>
                <button type="submit" className="px-4 py-2 bg-brand-navy text-white rounded-lg text-sm">সেভ করুন / Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ✅ + ( ) */}
      {showLogEditModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl shadow-2xl w-full max-w-sm">
            <h3 className="text-lg font-bold text-brand-navy mb-2">ঠিক করুন / Edit History</h3>
            <p className="text-xs text-gray-500 mb-4">{editLogData.productName} ({editLogData.size}/{editLogData.color}) - {editLogData.shop}</p>

            <form onSubmit={handleLogEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">New Quantity</label>
                <input
                  required
                  type="number"
                  min="0"
                  step="any"
                  className="w-full border p-2 rounded-lg font-bold"
                  value={editLogData.newQty}
                  onChange={(e) => setEditLogData({ ...editLogData, newQty: Number(e.target.value) })}
                />
                <p className="text-[10px] text-gray-400 mt-1">(If you increase or decrease quantity, warehouse and shop stock will update automatically)</p>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">New Total Price (Tk)</label>
                <input
                  required
                  type="number"
                  min="0"
                  step="any"
                  className="w-full border p-2 rounded-lg font-bold"
                  value={editLogData.newTotalPrice}
                  onChange={(e) => setEditLogData({ ...editLogData, newTotalPrice: Number(e.target.value) })}
                />
              </div>
              <div className="flex justify-between gap-2 pt-3 border-t mt-2">
                <button type="button" onClick={handleLogDelete} className="px-3 py-2 bg-red-100 text-red-600 rounded-lg text-sm font-bold hover:bg-red-200">
                  Delete
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowLogEditModal(false)} className="px-3 py-2 border rounded-lg text-sm">বাতিল / Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-brand-navy text-white rounded-lg text-sm">সেভ করুন / Save</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
