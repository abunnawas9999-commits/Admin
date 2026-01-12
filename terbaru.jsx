import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  onSnapshot, 
  doc, 
  updateDoc, 
  deleteDoc, 
  query,
  addDoc,
  getDocs
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken,
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  AlertCircle, 
  CheckCircle2, 
  Download, 
  Plus, 
  Trash2, 
  Search,
  Monitor,
  Edit2,
  Minus,
  Share2,
  Copy,
  ExternalLink,
  Check,
  X
} from 'lucide-react';

// Konfigurasi Firebase dari Environment
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'cctv-recap-imedco';

const App = () => {
  const [user, setUser] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copySuccess, setCopySuccess] = useState(false);
  
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newLocationName, setNewLocationName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editNameValue, setEditNameValue] = useState('');

  const availableYears = [2024, 2025, 2026];
  const LOGO_URL = "https://www.imedco.co.id/wp-content/uploads/2021/05/logo-imedco-2.png";

  const DEFAULT_CAMERAS = [
    "Lorong E/F Depan", "Lorong C/D Belakang", "Lorong G/H Depan", "Lorong A/B Belakang",
    "Lorong C/D Depan", "Lorong A/B Depan", "Halaman Office", "Lorong G/H Belakang",
    "Staging & Outbond", "Halaman Inbond", "Lorong E/F Belakang", "Halaman Outbond",
    "Inbond", "Office"
  ];

  // Efek Auth: Wajib untuk Firestore
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth error:", error);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) setLoading(true);
    });
    return () => unsubscribe();
  }, []);

  // Efek Data: Fetching dari Cloud Firestore
  useEffect(() => {
    if (!user) return;

    const locationsRef = collection(db, 'artifacts', appId, 'public', 'data', 'locations');
    
    const seedData = async () => {
      const snapshot = await getDocs(locationsRef);
      if (snapshot.empty) {
        for (const name of DEFAULT_CAMERAS) {
          await addDoc(locationsRef, {
            name: name,
            history: {},
            notes: "",
            createdAt: new Date().toISOString()
          });
        }
      }
    };

    seedData();

    const q = query(locationsRef);
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setLocations(data);
      setLoading(false);
    }, (error) => {
      console.error("Firestore error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const daysInMonth = useMemo(() => new Date(selectedYear, selectedMonth + 1, 0).getDate(), [selectedMonth, selectedYear]);
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const stats = useMemo(() => {
    let online = 0, offline = 0;
    const today = new Date().getDate().toString();
    const dateKey = `${selectedYear}-${selectedMonth}-${today}`;
    locations.forEach(loc => {
      const statusToday = loc.history?.[dateKey] || 'pending';
      if (statusToday === 'online') online++;
      else if (statusToday === 'offline') offline++;
    });
    return { total: locations.length, online, offline };
  }, [locations, selectedMonth, selectedYear]);

  // Handler: Copy Link ke Clipboard
  const copyLink = () => {
    try {
      const url = window.location.href;
      // Gunakan dummy input untuk copy di lingkungan iframe
      const el = document.createElement('textarea');
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Gagal menyalin link:', err);
    }
  };

  const toggleStatus = async (locationId, day) => {
    if (!user) return;
    const location = locations.find(l => l.id === locationId);
    if (!location) return;
    const dateKey = `${selectedYear}-${selectedMonth}-${day}`;
    const currentStatus = location.history?.[dateKey] || 'pending';
    let nextStatus = 'online';
    if (currentStatus === 'online') nextStatus = 'offline';
    else if (currentStatus === 'offline') nextStatus = 'maintenance';
    else if (currentStatus === 'maintenance') nextStatus = 'pending';
    
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'locations', locationId);
      await updateDoc(docRef, { [`history.${dateKey}`]: nextStatus });
    } catch (error) { console.error(error); }
  };

  const updateNotes = async (id, notes) => {
    if (!user) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'locations', id);
      await updateDoc(docRef, { notes });
    } catch (error) { console.error(error); }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <img src={LOGO_URL} alt="Imedco" className="h-16 mb-6 animate-pulse" />
        <div className="flex items-center gap-2">
           <div className="w-2 h-2 bg-blue-600 rounded-full animate-ping"></div>
           <p className="text-slate-400 font-black text-[10px] uppercase tracking-[0.3em]">Menghubungkan ke Cloud...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100">
      {/* Navbar Web App */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 px-4 py-3 md:px-8 no-print">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src={LOGO_URL} alt="Imedco Djaja" className="h-8 md:h-10 w-auto" />
            <div className="hidden sm:block h-8 w-[1px] bg-slate-200"></div>
            <div className="hidden sm:block">
              <h1 className="text-sm font-black text-slate-800 leading-none tracking-tight uppercase">CCTV Portal</h1>
              <p className="text-[9px] text-blue-600 font-bold uppercase tracking-widest">Surya Cisoka</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={copyLink}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-black uppercase transition-all border ${copySuccess ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              {copySuccess ? <Check size={14} /> : <Share2 size={14} />}
              <span className="hidden sm:inline">{copySuccess ? 'Link Disalin' : 'Bagikan Portal'}</span>
            </button>
            <button onClick={() => window.print()} className="bg-slate-900 text-white px-4 py-2 rounded-lg text-[10px] font-black flex items-center gap-2 hover:bg-black transition-all shadow-lg shadow-slate-200">
              <Download size={14} /> <span className="hidden sm:inline uppercase">Cetak Laporan</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-4 md:p-8 space-y-6">
        {/* Print Only Header */}
        <div className="hidden print:block border-b-4 border-black pb-4 mb-6">
           <div className="flex justify-between items-end">
              <img src={LOGO_URL} alt="Logo" className="h-16 w-auto" />
              <div className="text-right">
                 <h1 className="text-2xl font-black italic">LOGSHEET PEMANTAUAN CCTV</h1>
                 <p className="text-sm font-bold">PT. IMEDCO DJAJA - GUDANG SURYA CISOKA</p>
                 <div className="mt-2 bg-black text-white px-3 py-1 inline-block text-[10px] font-black uppercase tracking-widest">
                    Periode: {["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"][selectedMonth]} {selectedYear}
                 </div>
              </div>
           </div>
        </div>

        {/* Dashboard Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-xl"><Monitor size={20} /></div>
              <span className="text-[10px] font-black text-slate-300 uppercase">Unit</span>
            </div>
            <h3 className="text-2xl font-black">{stats.total}</h3>
            <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Total Titik Kamera</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-emerald-500">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl"><CheckCircle2 size={20} /></div>
              <span className="text-[10px] font-black text-emerald-300 uppercase">Active</span>
            </div>
            <h3 className="text-2xl font-black text-emerald-600">{stats.online}</h3>
            <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Online Hari Ini</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-rose-500">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-rose-50 text-rose-600 rounded-xl"><AlertCircle size={20} /></div>
              <span className="text-[10px] font-black text-rose-300 uppercase">Offline</span>
            </div>
            <h3 className="text-2xl font-black text-rose-600">{stats.offline}</h3>
            <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Masalah Terdeteksi</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-slate-50 text-slate-400 rounded-xl"><Minus size={20} /></div>
              <span className="text-[10px] font-black text-slate-200 uppercase">Pending</span>
            </div>
            <h3 className="text-2xl font-black text-slate-400">{stats.total - stats.online - stats.offline}</h3>
            <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Belum Terverifikasi</p>
          </div>
        </section>

        {/* Data Table Area */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden print:border-none print:shadow-none">
          <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 no-print bg-slate-50/50 border-b border-slate-100">
             <div className="flex flex-col sm:flex-row gap-4 items-center flex-1">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
                  <input 
                    type="text" placeholder="Cari titik kamera..." 
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-4 focus:ring-blue-500/5 transition-all"
                    value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm w-full sm:w-auto">
                  <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))} className="bg-transparent text-[10px] font-black uppercase px-3 py-1.5 outline-none cursor-pointer">
                    {["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"].map((m, i) => (
                      <option key={m} value={i}>{m}</option>
                    ))}
                  </select>
                  <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} className="bg-transparent text-[10px] font-black uppercase px-3 py-1.5 outline-none cursor-pointer border-l border-slate-100">
                    {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
             </div>
             <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-[10px] font-black uppercase flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
               <Plus size={16} /> Unit Baru
             </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse table-fixed">
              <thead>
                <tr className="bg-slate-50/80 print:bg-slate-100">
                  <th className="p-4 text-[9px] font-black text-slate-500 uppercase sticky left-0 bg-slate-50 z-10 border-r border-slate-200 w-[200px] print:text-black">LOKASI KAMERA</th>
                  {daysArray.map(day => (
                    <th key={day} className="p-1 text-[8px] font-black text-slate-400 text-center w-[30px] border-b border-slate-100 print:text-black">{day}</th>
                  ))}
                  <th className="p-4 text-[9px] font-black text-slate-500 uppercase border-l border-slate-200 w-[180px] print:text-black">REMARKS / CATATAN</th>
                  <th className="p-4 text-[9px] font-black text-slate-500 uppercase text-right w-[60px] no-print">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {locations
                  .filter(l => l.name.toLowerCase().includes(searchTerm.toLowerCase()))
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((location) => (
                    <tr key={location.id} className="hover:bg-blue-50/20 group transition-colors">
                      <td className="p-4 font-bold text-slate-700 sticky left-0 bg-white z-10 border-r border-slate-100 group-hover:bg-blue-50/30 print:text-[10px]">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate uppercase text-[11px]">{location.name}</span>
                          <button 
                            onClick={() => { setEditingId(location.id); setEditNameValue(location.name); }} 
                            className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-white rounded-lg no-print text-slate-300 hover:text-blue-600 transition-all shadow-sm"
                          >
                            <Edit2 size={12} />
                          </button>
                        </div>
                      </td>
                      {daysArray.map(day => {
                        const status = location.history?.[`${selectedYear}-${selectedMonth}-${day}`] || 'pending';
                        const statusColors = {
                          online: 'bg-emerald-500 shadow-emerald-200',
                          offline: 'bg-rose-500 shadow-rose-200',
                          maintenance: 'bg-amber-400 shadow-amber-200',
                          pending: 'bg-white border-slate-200 border'
                        };
                        return (
                          <td key={day} className="p-0.5 border-b border-slate-50 print:border-slate-300">
                            <button
                              onClick={() => toggleStatus(location.id, day)}
                              className={`w-6 h-6 rounded-md mx-auto block transition-all hover:scale-110 active:scale-90 print:border print:border-black shadow-sm ${statusColors[status]}`}
                            >
                               <span className="hidden print:block text-[8px] font-black text-white">
                                {status === 'online' ? 'P' : status === 'offline' ? 'X' : status === 'maintenance' ? 'M' : ''}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                      <td className="p-2 border-l border-slate-100 print:border-slate-300">
                        <textarea 
                          rows="1"
                          placeholder="..."
                          value={location.notes || ""}
                          onChange={(e) => updateNotes(location.id, e.target.value)}
                          className="w-full bg-transparent border-none text-[9px] focus:ring-0 resize-none min-h-[24px] leading-tight hover:bg-slate-50 p-1 rounded-md outline-none print:p-0 placeholder:text-slate-200"
                        />
                      </td>
                      <td className="p-4 text-right no-print">
                        <button 
                          onClick={async () => { if(confirm(`Hapus unit ${location.name}?`)) await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'locations', location.id)) }} 
                          className="text-slate-200 hover:text-rose-500 transition-all p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          
          <div className="p-8 bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-8 print:bg-white print:text-black print:border-t-2 print:border-black print:p-4">
            <div className="grid grid-cols-2 sm:flex flex-wrap gap-6 text-[10px] font-black tracking-wider uppercase">
              <div className="flex items-center gap-3"><span className="w-4 h-4 rounded-md bg-emerald-500 shadow-lg shadow-emerald-500/20"></span> ONLINE (P)</div>
              <div className="flex items-center gap-3"><span className="w-4 h-4 rounded-md bg-rose-500 shadow-lg shadow-rose-500/20"></span> OFFLINE (X)</div>
              <div className="flex items-center gap-3"><span className="w-4 h-4 rounded-md bg-amber-400 shadow-lg shadow-amber-500/20"></span> MAINTENANCE (M)</div>
              <div className="flex items-center gap-3"><span className="w-4 h-4 rounded-md bg-white border-2 border-slate-700"></span> PENDING / KOSONG</div>
            </div>
            <div className="flex items-center gap-5 no-print">
              <img src={LOGO_URL} alt="Imedco" className="h-10 brightness-0 invert opacity-50" />
              <div className="h-10 w-[1px] bg-slate-800"></div>
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-[0.3em]">Cloud Infrastructure<br/>Imedco Djaja System</p>
            </div>
          </div>
        </div>

        {/* Signature Area (Print) */}
        <div className="hidden print:grid grid-cols-3 gap-12 mt-16 text-center text-[10px] font-black uppercase">
           <div className="space-y-24">
              <p>Dibuat Oleh,</p>
              <div className="border-t-2 border-black w-48 mx-auto pt-2">Security On Duty</div>
           </div>
           <div className="space-y-24">
              <p>Diperiksa Oleh,</p>
              <div className="border-t-2 border-black w-48 mx-auto pt-2">IT Coordinator</div>
           </div>
           <div className="space-y-24">
              <p>Diketahui Oleh,</p>
              <div className="border-t-2 border-black w-48 mx-auto pt-2">Warehouse Manager</div>
           </div>
        </div>
      </main>

      <footer className="py-16 flex flex-col items-center gap-6 no-print opacity-30 hover:opacity-100 transition-opacity">
        <img src={LOGO_URL} alt="Imedco Djaja" className="h-12" />
        <div className="flex items-center gap-4 text-[9px] font-black text-slate-400 tracking-[0.4em] uppercase">
          <span>Reliability</span>
          <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
          <span>Security</span>
          <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
          <span>Cloud Storage</span>
        </div>
      </footer>

      {/* Modals */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md no-print">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100">
               <h2 className="font-black text-xs uppercase tracking-widest text-slate-800">Registrasi Kamera Baru</h2>
               <p className="text-[10px] text-slate-400 mt-1 uppercase">Masukkan detail lokasi titik CCTV</p>
            </div>
            <div className="p-6">
              <input 
                autoFocus type="text" value={newLocationName} 
                onChange={(e) => setNewLocationName(e.target.value)} 
                placeholder="CONTOH: PINTU GERBANG..." 
                className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:ring-4 focus:ring-blue-500/10 font-bold uppercase transition-all"
              />
            </div>
            <div className="p-6 bg-slate-50 flex gap-3">
              <button onClick={() => setIsModalOpen(false)} className="flex-1 px-4 py-3 text-[10px] font-black uppercase text-slate-400 hover:text-slate-600">Batal</button>
              <button 
                onClick={async () => {
                  if (!newLocationName.trim()) return;
                  await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'locations'), {
                    name: newLocationName, history: {}, notes: "", createdAt: new Date().toISOString()
                  });
                  setNewLocationName('');
                  setIsModalOpen(false);
                }} 
                className="flex-1 px-4 py-3 text-[10px] font-black uppercase bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
              >
                Simpan Unit
              </button>
            </div>
          </div>
        </div>
      )}

      {editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md no-print">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100">
               <h2 className="font-black text-xs uppercase tracking-widest text-emerald-600">Update Nama Lokasi</h2>
               <p className="text-[10px] text-slate-400 mt-1 uppercase">Perubahan akan langsung sinkron ke Cloud</p>
            </div>
            <div className="p-6">
              <input 
                autoFocus type="text" value={editNameValue} 
                onChange={(e) => setEditNameValue(e.target.value)} 
                className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs outline-none focus:ring-4 focus:ring-emerald-500/10 font-bold uppercase transition-all"
              />
            </div>
            <div className="p-6 bg-slate-50 flex gap-3">
              <button onClick={() => setEditingId(null)} className="flex-1 px-4 py-3 text-[10px] font-black uppercase text-slate-400">Batal</button>
              <button 
                onClick={async () => {
                   if (!editNameValue.trim()) return;
                   await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'locations', editingId), { name: editNameValue });
                   setEditingId(null);
                }} 
                className="flex-1 px-4 py-3 text-[10px] font-black uppercase bg-emerald-600 text-white rounded-2xl shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; margin: 0; }
          main { padding: 0 !important; max-width: 100% !important; }
          th, td { border: 1px solid #000 !important; color: black !important; }
          .bg-emerald-500 { background-color: #10b981 !important; }
          .bg-rose-500 { background-color: #f43f5e !important; }
          .bg-amber-400 { background-color: #fbbf24 !important; }
          @page { size: landscape; margin: 5mm; }
        }
        *::-webkit-scrollbar { width: 6px; height: 6px; }
        *::-webkit-scrollbar-track { background: transparent; }
        *::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        *::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
    </div>
  );
};

export default App;
