import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, doc, updateDoc, getDocs, getDoc, addDoc, setDoc } from 'firebase/firestore';
import { Coffee, Trash2, X, Plus, Minus, LayoutGrid, Pizza, Settings, Receipt, Wallet, Play, Square, Coins, CheckCircle } from 'lucide-react';

function Home() {
  const [stollar, setStollar] = useState([]);
  const [barMenu, setBarMenu] = useState([]);
  const [kassa, setKassa] = useState(0);
  const [adminPanel, setAdminPanel] = useState(false);
  const [barOynasi, setBarOynasi] = useState(null);
  const [hisoblar, setHisoblar] = useState([]);
  
  const [yangiStolNomi, setYangiStolNomi] = useState("");
  const [yangiMahsulotNomi, setYangiMahsulotNomi] = useState("");
  const [yangiMahsulotNarxi, setYangiMahsulotNarxi] = useState("");
  
  const [hozir, setHozir] = useState(Date.now());
  
  const minutlikNarx = 35000; 

  const boshStollar = stollar.filter((s) => s.isAvailable).length;
  const bandStollar = stollar.filter((s) => !s.isAvailable).length;

  function yuklash() {
    getDocs(collection(db, "stollar")).then((res) => {
      setStollar(res.docs.map((d) => ({ ...d.data(), id: d.id })));
    });
    getDoc(doc(db, "settings", "bar_menu")).then((res) => {
      if (res.exists()) setBarMenu(res.data().items || []);
    });
    getDoc(doc(db, "settings", "kassa")).then((res) => {
      if (res.exists()) setKassa(res.data().total || 0);
    });
  }

  useEffect(() => {
    yuklash();
    const interval = setInterval(() => setHozir(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  function handleStolQoshish() {
    if (!yangiStolNomi) return;
    addDoc(collection(db, "stollar"), { name: yangiStolNomi, isAvailable: true, barOrders: [] }).then(() => {
      setYangiStolNomi("");
      yuklash();
    });
  }

  function handleMahsulotQoshish() {
    if (!yangiMahsulotNomi || !yangiMahsulotNarxi) return;
    const yangiRuyxat = [...barMenu, { name: yangiMahsulotNomi, price: Number(yangiMahsulotNarxi) }];
    
    setDoc(doc(db, "settings", "bar_menu"), { items: yangiRuyxat }).then(() => {
      setYangiMahsulotNomi("");
      setYangiMahsulotNarxi("");
      yuklash();
    });
  }

  function handleMahsulotOchirish(nomi) {
    const yangiRuyxat = barMenu.filter((x) => x.name !== nomi);
    setDoc(doc(db, "settings", "bar_menu"), { items: yangiRuyxat }).then(yuklash);
  }

  function vaqtniHisobla(stol) {
    if (stol.isAvailable || !stol.startTime) return "00:00:00";
    let farq = Math.max(0, Math.floor(((stol.endTime || hozir) - stol.startTime) / 1000));
    let h = Math.floor(farq / 3600);
    let m = Math.floor((farq % 3600) / 60);
    let s = farq % 60;
    return (h < 10 ? "0" + h : h) + ":" + (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
  }

  const stolniBoshlash = (id) => {
    updateDoc(doc(db, "stollar", id), { isAvailable: false, startTime: Date.now(), endTime: null, barOrders: [] }).then(yuklash);
  };

  const stolniToxtatish = (s) => {
    let farqVaqt = Date.now() - s.startTime;
    let jamiSekundlar = Math.floor(farqVaqt / 1000);
    
    let aniqMinut = jamiSekundlar / 60;
    let stolPuli = Math.round(aniqMinut * minutlikNarx); 
    
    let barPuli = 0;
    const olinganNarsalar = s.barOrders ? [...s.barOrders] : [];
    olinganNarsalar.forEach((i) => { barPuli += (Number(i.price) * i.count); });

    let h = Math.floor(jamiSekundlar / 3600);
    let m = Math.floor((jamiSekundlar % 3600) / 60);
    let sekund = jamiSekundlar % 60;
    let vaqtTekst = `${h < 10 ? "0" + h : h}:${m < 10 ? "0" + m : m}:${sekund < 10 ? "0" + sekund : sekund}`;

    if (hisoblar.some(h => h.id === s.id)) return;

    setHisoblar([...hisoblar, { ...s, vaqtTekst, stolPuli, barPuli, olinganNarsalar, jami: stolPuli + barPuli }]);
    updateDoc(doc(db, "stollar", s.id), { endTime: Date.now() }).then(yuklash);
  };

  function barAmali(stolId, mahsulot, amal) {
    let stol = stollar.find((x) => x.id === stolId);
    if (!stol) return;

    let orders = stol.barOrders ? [...stol.barOrders] : [];
    let bor = orders.find((itm) => itm.name === mahsulot.name);

    if (bor) {
      bor.count = (amal === 'plus') ? bor.count + 1 : bor.count - 1;
      if (bor.count < 1) orders = orders.filter((x) => x.name !== mahsulot.name);
    } else if (amal === 'plus') {
      orders.push({ ...mahsulot, count: 1 });
    }

    setStollar(stollar.map(s => s.id === stolId ? { ...s, barOrders: orders } : s));
    updateDoc(doc(db, "stollar", stolId), { barOrders: orders }).then(yuklash);
  }

  const tolovniYakunlash = (h) => {
    updateDoc(doc(db, "settings", "kassa"), { total: kassa + h.jami }).then(() => {
      updateDoc(doc(db, "stollar", h.id), { isAvailable: true, startTime: null, endTime: null, barOrders: [] }).then(() => {
        setHisoblar(hisoblar.filter((x) => x.id !== h.id));
        yuklash();
      });
    });
  };

  return (
    <div className="flex h-screen w-full bg-[#04060a] text-slate-100 font-sans overflow-hidden">
      
      {/* 1. SIDEBAR */}
      <div className="w-64 bg-[#080b11] p-4 flex flex-col border-r border-slate-900 shrink-0 relative shadow-[5px_0_25px_rgba(0,0,0,0.5)] z-20">
        <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-500"></div>
        
        <div className="mb-4 pt-1">
          <h1 className="text-lg font-black text-center tracking-wide bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400 bg-clip-text text-transparent uppercase font-mono">
            🎱 Billiard Pro
          </h1>
          <p className="text-[8px] text-center text-slate-500 font-bold tracking-widest uppercase mt-0.5">Management System</p>
        </div>
        
        <div className="grid grid-cols-2 gap-2 mb-4 bg-[#0d111a] p-2.5 rounded-xl border border-slate-800/60 shadow-inner">
          <div className="text-center p-1 rounded-lg bg-emerald-950/10 border border-emerald-500/20">
            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-0.5">Bo'sh</span>
            <span className="text-lg font-mono font-black text-emerald-400">{boshStollar}</span>
          </div>
          <div className="text-center p-1 rounded-lg bg-rose-950/10 border border-rose-500/20">
            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-0.5">Band</span>
            <span className="text-lg font-mono font-black text-rose-400">{bandStollar}</span>
          </div>
          <div className="col-span-2 text-center text-[10px] font-semibold text-slate-400 border-t border-slate-800/80 pt-1.5 mt-0.5 flex justify-between items-center px-1">
            <span>Umumiy stollar:</span>
            <span className="font-mono font-bold text-indigo-400">{stollar.length} ta</span>
          </div>
        </div>
        
        <div className="space-y-1">
          <button onClick={() => setAdminPanel(false)} className={`flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs font-bold transition-all duration-300 ${!adminPanel ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-[0_4px_12px_rgba(6,182,212,0.15)] translate-x-1' : 'text-slate-400 hover:bg-slate-800/40 hover:text-white'}`}>
            <LayoutGrid size={14}/> Asosiy Monitor
          </button>
          <button onClick={() => setAdminPanel(true)} className={`flex items-center gap-2 w-full px-3 py-2 rounded-lg text-xs font-bold transition-all duration-300 ${adminPanel ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-[0_4px_12px_rgba(6,182,212,0.15)] translate-x-1' : 'text-slate-400 hover:bg-slate-800/40 hover:text-white'}`}>
            <Settings size={14}/> Admin Sozlamalari
          </button>
        </div>

        <div className="mt-auto p-2.5 bg-gradient-to-b from-[#0d111a] to-[#121824] border border-slate-800/80 rounded-xl relative overflow-hidden group shadow-lg">
          <div className="absolute -right-3 -bottom-3 text-slate-800/10 group-hover:scale-110 transition duration-300">
            <Wallet size={40}/>
          </div>
          <div className="flex items-center gap-1 mb-0.5">
            <Coins size={10} className="text-cyan-400" />
            <span className="text-[8px] text-slate-400 uppercase tracking-wider font-bold">Kassa Balansi</span>
          </div>
          <p className="text-lg font-mono font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400">
            {kassa} <span className="text-[9px] font-sans text-slate-400 font-normal">UZS</span>
          </p>
        </div>
      </div>

      {/* 2. ASOSIY ISH MAYDONI */}
      <div className="flex-1 h-full p-6 overflow-y-auto bg-[#04060a]">
        {adminPanel ? (
          <div className="max-w-4xl mx-auto space-y-5">
            <h2 className="text-xl font-black tracking-tight text-white border-b border-slate-800 pb-2 flex items-center gap-2">
              <Settings className="text-cyan-500" size={18} /> Tizimni sozlash
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#080b11] p-5 rounded-xl border border-slate-800/80 shadow-xl">
                <h3 className="text-xs font-bold mb-3 text-cyan-400 uppercase tracking-wider">Yangi stol o'rnatish</h3>
                <input value={yangiStolNomi} onChange={(e) => setYangiStolNomi(e.target.value)} className="w-full px-3 py-2 bg-[#0d111a] rounded-lg mb-3 outline-none border border-slate-800 text-sm text-white focus:border-cyan-500 transition-colors" placeholder="Masalan: Stol #5 VIP"/>
                <button onClick={handleStolQoshish} className="w-full bg-cyan-600 hover:bg-cyan-500 py-2 rounded-lg text-xs font-bold transition shadow-lg shadow-cyan-950">STOLNI QO'SHISH</button>
              </div>

              <div className="bg-[#080b11] p-5 rounded-xl border border-slate-800/80 shadow-xl">
                <h3 className="text-xs font-bold mb-3 text-emerald-400 uppercase tracking-wider">Bar uchun mahsulot</h3>
                <input value={yangiMahsulotNomi} onChange={(e) => setYangiMahsulotNomi(e.target.value)} className="w-full px-3 py-2 bg-[#0d111a] rounded-lg mb-2 outline-none border border-slate-800 text-sm text-white focus:border-emerald-500 transition-colors" placeholder="Mahsulot nomi (Coca-Cola 0.5)"/>
                <input type="number" value={yangiMahsulotNarxi} onChange={(e) => setYangiMahsulotNarxi(e.target.value)} className="w-full px-3 py-2 bg-[#0d111a] rounded-lg mb-3 outline-none border border-slate-800 text-sm text-white focus:border-emerald-500 transition-colors" placeholder="Sotuv narxi (so'm)"/>
                <button onClick={handleMahsulotQoshish} className="w-full bg-emerald-600 hover:bg-emerald-500 py-2 rounded-lg text-xs font-bold transition shadow-lg shadow-emerald-950">MAHSULOTNI QO'SHISH</button>
              </div>
            </div>

            <div className="bg-[#080b11] p-5 rounded-xl border border-slate-800/80 shadow-xl">
              <h3 className="text-xs font-bold mb-3 uppercase tracking-wider text-slate-400">Joriy Bar Menyusi</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {barMenu.map((m, i) => (
                  <div key={i} className="flex justify-between items-center bg-[#0d111a] p-3 rounded-lg border border-slate-800/40">
                    <div>
                      <p className="font-bold text-xs text-slate-200">{m.name}</p>
                      <p className="text-[11px] font-mono text-cyan-400 mt-0.5">{m.price} so'm</p>
                    </div>
                    <button onClick={() => handleMahsulotOchirish(m.name)} className="text-rose-500 p-1.5 hover:bg-rose-500/10 rounded-md transition-colors"><Trash2 size={14}/></button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <LayoutGrid size={14} className="text-cyan-400" /> Bilyard stollari
            </h3>
            
            {/* O'LCHAMLAR KICHRAYTIRILDI: minmax endi 250px (haddan tashqari katta emas, juda ixcham) */}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
              {stollar.map((s) => {
                const activeBarTotal = s.barOrders?.reduce((acc, current) => acc + (current.price * current.count), 0) || 0;
                return (
                  <div key={s.id} className={`rounded-2xl border relative shadow-md p-4 flex flex-col justify-between min-h-[190px] max-h-[220px] overflow-hidden group ${!s.isAvailable ? 'bg-gradient-to-b from-[#121124] to-[#080a10] border-purple-500/40 shadow-[0_8px_20px_rgba(147,51,234,0.1)]' : 'bg-[#080b11] border-slate-800/80 hover:border-slate-700 transition-all duration-200'}`}>
                    <div className={`absolute top-0 left-0 w-full h-[2.5px] ${!s.isAvailable ? 'bg-gradient-to-r from-purple-500 via-pink-500 to-purple-500' : 'bg-slate-800'}`}></div>
                    
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <h2 className="text-sm font-black tracking-wide text-slate-200 group-hover:text-cyan-400 transition duration-200">{s.name}</h2>
                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black tracking-widest uppercase shrink-0 ${s.isAvailable ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'}`}>
                          {s.isAvailable ? "Bo'sh" : "O'yinda"}
                        </span>
                      </div>

                      {/* Taymer bloki kichikroq, ixcham font o'lchamda qilindi */}
                      <div className={`text-2xl font-mono font-bold text-center py-3 rounded-xl mb-3 tracking-tight border shadow-inner transition-colors duration-300 ${!s.isAvailable ? 'bg-[#18142c] text-purple-400 border-purple-900/50 shadow-[inset_0_2px_6px_rgba(0,0,0,0.5)]' : 'bg-[#05070c] text-slate-600 border-slate-900/60'}`}>
                        {vaqtniHisobla(s)}
                      </div>
                    </div>
                    
                    {s.isAvailable ? (
                      <button onClick={() => stolniBoshlash(s.id)} className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 py-2 rounded-xl font-black text-[10px] tracking-widest text-white flex items-center justify-center gap-1.5 transition duration-150 active:scale-[0.98] shrink-0">
                        <Play size={12} fill="currentColor"/> START O'YIN
                      </button>
                    ) : (
                      <div className="space-y-1.5 shrink-0">
                        <div className="flex gap-1.5">
                          <button onClick={() => setBarOynasi(s)} className="px-3 bg-[#111622] border border-slate-800 text-slate-300 rounded-xl flex justify-center items-center hover:bg-slate-800 hover:text-cyan-400 transition duration-150 shrink-0">
                            <Coffee size={14}/>
                          </button>
                          <button onClick={() => stolniToxtatish(s)} className="flex-1 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 py-2 rounded-xl font-black text-[10px] tracking-widest text-white flex items-center justify-center gap-1.5 transition duration-150 active:scale-[0.98] whitespace-nowrap">
                            <Square size={10} fill="currentColor"/> TO'XTATISH
                          </button>
                        </div>
                        {activeBarTotal > 0 && (
                          <div className="text-center text-[10px] font-mono font-bold text-purple-400 bg-purple-950/20 py-1 rounded-md border border-purple-900/30">
                            🍹 Bar: {activeBarTotal} so'm
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. O'NG TOMONDEGI CHEK PANELI */}
      {!adminPanel && hisoblar.length > 0 && (
        <div className="w-80 bg-white text-slate-900 border-l border-slate-200 flex flex-col shrink-0 h-full shadow-[-5px_0_25px_rgba(0,0,0,0.15)] animate-in slide-in-from-right duration-300 z-10">
          
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <div className="flex items-center gap-1.5 text-slate-800">
              <Receipt size={16} className="text-amber-500" />
              <span className="font-bold text-xs uppercase font-mono">Chiqarilgan Cheklar ({hisoblar.length})</span>
            </div>
            <button onClick={() => setHisoblar([])} className="p-1 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition">
              <X size={16}/>
            </button>
          </div>

          <div className="flex-1 p-3 overflow-y-auto space-y-6 bg-slate-100/60">
            {hisoblar.map((h) => (
              <div key={h.id} className="bg-white rounded-xl shadow-md p-4 font-mono text-[11px] relative flex flex-col justify-between min-h-[340px] border border-slate-200">
                <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-orange-500 rounded-t-xl"></div>
                
                <div>
                  <div className="text-center pb-1.5 border-b border-dashed border-slate-300 mb-2.5">
                    <p className="text-sm font-black text-slate-950 uppercase">{h.name}</p>
                    <p className="text-[8px] font-bold text-slate-400 tracking-wider mt-0.5">Billiard Pro Club</p>
                  </div>

                  <div className="space-y-1 mb-2.5 text-slate-700">
                    <div className="flex justify-between">
                      <span>Vaqt:</span>
                      <span className="font-bold text-slate-950">{h.vaqtTekst}</span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span>Tarif (1m):</span>
                      <span>{minutlikNarx.toLocaleString()} so'm</span>
                    </div>
                    <div className="flex justify-between text-slate-950 pt-1 font-bold border-t border-slate-100">
                      <span>Vaqt jami:</span>
                      <span>{h.stolPuli.toLocaleString()} so'm</span>
                    </div>
                  </div>

                  {h.olinganNarsalar && h.olinganNarsalar.length > 0 && (
                    <div className="border-t border-dashed border-slate-200 pt-2 mt-2">
                      <p className="text-[9px] font-black text-indigo-600 uppercase mb-1">🍹 Bar xizmatlari:</p>
                      <div className="space-y-1 max-h-[90px] overflow-auto pr-1">
                        {h.olinganNarsalar.map((narsa, idx) => (
                          <div key={idx} className="flex justify-between text-slate-600 text-[10px]">
                            <span>{narsa.name} x{narsa.count}</span>
                            <span className="font-medium text-slate-900">{(narsa.price * narsa.count)} so'm</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-between font-bold text-slate-950 border-t border-slate-100 pt-1 mt-1">
                        <span>Bar jami:</span>
                        <span>{h.barPuli} so'm</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-2 border-t-2 border-double border-slate-200 relative">
                  <div className="flex justify-between items-baseline text-slate-950 mb-2.5">
                    <span className="font-bold text-[10px]">JAMI:</span>
                    <span className="text-sm font-black text-blue-600">{h.jami} UZS</span>
                  </div>

                  <button onClick={() => tolovniYakunlash(h)} className="w-full bg-slate-950 hover:bg-emerald-600 text-white py-2 rounded-lg text-xs font-bold text-center uppercase transition-all duration-150 flex items-center justify-center gap-1.5">
                    <CheckCircle size={12}/> TO'LOV QILINDI
                  </button>
                  
                  <div className="absolute -bottom-[18px] left-0 right-0 h-1.5 bg-white" style={{ clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 95% 40%, 90% 100%, 85% 40%, 80% 100%, 75% 40%, 70% 100%, 65% 40%, 60% 100%, 55% 40%, 50% 100%, 45% 40%, 40% 100%, 35% 40%, 30% 100%, 25% 40%, 20% 100%, 15% 40%, 10% 100%, 5% 40%, 0% 100%)" }}></div>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* 4. MODAL BAR OYNASI */}
      {barOynasi && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#080b11] p-5 rounded-2xl w-full max-w-sm border border-slate-800/80 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-cyan-500 to-blue-500"></div>
            
            <div className="flex justify-between items-center mb-4">
              <span className="text-xs font-black uppercase text-cyan-400 tracking-wider flex items-center gap-1.5">
                <Pizza size={14}/> Bar xizmati: {barOynasi.name}
              </span>
              <button onClick={() => setBarOynasi(null)} className="p-1 bg-slate-800 text-slate-400 hover:text-white rounded-full transition"><X size={14}/></button>
            </div>

            <div className="space-y-1.5 max-h-[260px] overflow-auto pr-1">
              {barMenu.map((m, i) => {
                let stol = stollar.find((x) => x.id === barOynasi.id);
                let order = stol?.barOrders?.find((o) => o.name === m.name);
                return (
                  <div key={i} className="flex justify-between items-center p-2.5 bg-[#0d111a] rounded-lg border border-slate-800/50 hover:border-slate-700 transition">
                    <div>
                      <span className="font-bold text-xs text-slate-200 block">{m.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono mt-0.5">{m.price} so'm</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => barAmali(barOynasi.id, m, 'minus')} className="w-7 h-7 flex items-center justify-center bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-md transition"><Minus size={12}/></button>
                      <span className="font-mono text-sm font-bold w-5 text-center text-white">{order ? order.count : 0}</span>
                      <button onClick={() => barAmali(barOynasi.id, m, 'plus')} className="w-7 h-7 flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-md transition"><Plus size={12}/></button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button onClick={() => setBarOynasi(null)} className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 py-2.5 mt-4 rounded-lg font-black text-[10px] tracking-widest uppercase text-white shadow-lg transition">
              SAQLASH VA ORQAGA
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

export default Home;