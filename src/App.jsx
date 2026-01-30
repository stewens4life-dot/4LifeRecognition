import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  serverTimestamp, 
  setDoc,
  writeBatch,
  query,
  getDocs,
  where
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  Users, Edit2, Trash2, Tv, Settings, ChevronLeft, Award, Sparkles, Loader2, 
  Image as ImageIcon, ArrowLeft, Palette, ChevronDown, ChevronUp, FileUp, 
  Search, CheckCircle, Lock, LogIn, Eye, EyeOff, AlertTriangle, Link, X, AlertCircle, ArrowRight
} from 'lucide-react';

// --- FIREBASE CONFIGURATION ---
const getFirebaseConfig = () => {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    return JSON.parse(__firebase_config);
  }

  let env = {};
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      env = import.meta.env;
    }
  } catch (e) {}

  return {
    apiKey: env.VITE_FIREBASE_API_KEY || "",
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "",
    projectId: env.VITE_FIREBASE_PROJECT_ID || "",
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: env.VITE_FIREBASE_APP_ID || ""
  };
};

const firebaseConfig = getFirebaseConfig();
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : '4life-reconocimientos';

const ADMIN_PASSWORD = "4LIFE"; 

const RANKS = [
  { id: 'builder', label: 'Constructor', color: '#1e3a8a' },
  { id: 'builder_elite', label: 'Constructor Élite', color: '#1e40af' },
  { id: 'diamond', label: 'Diamante', color: '#0891b2' },
  { id: 'diamond_elite', label: 'Diamante Élite', color: '#0e7490' },
  { id: 'presidential', label: 'Presidencial', color: '#4338ca' },
  { id: 'presidential_elite', label: 'Presidencial Élite', color: '#312e81' },
  { id: 'bronze', label: 'Bronce', color: '#7c2d12' },
  { id: 'bronze_elite', label: 'Bronce Élite', color: '#92400e' },
  { id: 'silver', label: 'Plata', color: '#4b5563' },
  { id: 'silver_elite', label: 'Plata Élite', color: '#374151' },
  { id: 'gold', label: 'Oro', color: '#854d0e' },
  { id: 'gold_elite', label: 'Oro Élite', color: '#713f12' },
  { id: 'platinum', label: 'Platino', color: '#334155' },
  { id: 'platinum_elite', label: 'Platino Élite', color: '#1e293b' },
];

const GOLD_START_INDEX = 10;
const SILVER_START_INDEX = 8;
const ANIMATION_DURATION = 5000;
const SILVER_DURATION = 6000;
const PREMIUM_DURATION = 11000;
const TRANSITION_DURATION = 4500;
const DEFAULT_PC_PIN = "https://firebasestorage.googleapis.com/v0/b/reconocimientos-4life.appspot.com/o/assets%2Fpc-pin.png?alt=media";

// --- UI COMPONENTS ---

const ImageWithSkeleton = ({ src, alt, className, ...props }) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!loaded && !error && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center">
          <ImageIcon className="text-gray-300 opacity-50" size={24} />
        </div>
      )}
      <img
        src={src}
        alt={alt}
        className={`w-full h-full object-cover transition-opacity duration-700 ease-in-out ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)}
        loading="lazy"
        {...props}
      />
    </div>
  );
};

const compressImage = (file, maxWidth, quality = 0.8, type = 'image/jpeg') => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = (maxWidth / width) * height;
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL(type, quality));
      };
    };
  });
};

const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`fixed top-6 right-6 z-[100] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-right border ${type === 'error' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-green-50 text-green-700 border-green-100'}`}>
      {type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
      <span className="text-xs font-black uppercase tracking-wide">{message}</span>
      <button onClick={onClose} className="ml-2 hover:opacity-70"><X size={16} /></button>
    </div>
  );
};

// --- MAIN APP ---

export default function App() {
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [currentHash, setCurrentHash] = useState(window.location.hash);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const handleHashChange = () => setCurrentHash(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth error:", error);
        setAuthError(error.code);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      unsubscribe();
    }
  }, []);

  const view = useMemo(() => {
    if (currentHash === '#/tv') return 'tv';
    if (currentHash === '#/admin') return 'admin';
    return 'home';
  }, [currentHash]);

  const navigate = (path) => { window.location.hash = path; };

  if (authError === 'auth/configuration-not-found') {
    return (
      <div className="h-screen bg-[#0a0a0a] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-red-500/10 p-6 rounded-full mb-6 border border-red-500/20">
          <AlertTriangle className="text-red-500 w-12 h-12" />
        </div>
        <h1 className="text-white text-2xl font-black uppercase tracking-tighter mb-4">Configuración Requerida</h1>
        <p className="text-gray-400 max-w-md text-sm mb-8 leading-relaxed">
          Debes habilitar el inicio de sesión <strong>Anónimo</strong> en la consola de Firebase (Authentication {' > '} Sign-in method).
        </p>
        <button onClick={() => window.location.reload()} className="px-8 py-3 bg-white text-black font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-amber-500 transition-colors">Reintentar</button>
      </div>
    );
  }

  if (!user) return <div className="h-screen bg-black flex items-center justify-center text-amber-500 font-sans tracking-[0.2em] animate-pulse uppercase text-xs">Sincronizando...</div>;

  return (
    <div className="min-h-screen font-sans bg-gray-50 text-gray-900">
      {view === 'home' && <HomeSelector navigate={navigate} />}
      {view === 'admin' && (isAuthenticated 
          ? <AdminPanel user={user} onBack={() => navigate('/')} />
          : <LoginScreen onLogin={() => setIsAuthenticated(true)} onBack={() => navigate('/')} />
      )}
      {view === 'tv' && <TVPlayer user={user} onBack={() => navigate('/')} />}
    </div>
  );
}

function LoginScreen({ onLogin, onBack }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) onLogin();
    else {
      setError(true);
      setTimeout(() => setError(false), 2000);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-50 p-4">
      <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border border-gray-100 max-w-sm w-full space-y-8 animate-zoom-in">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-600"><Lock size={32} /></div>
          <h2 className="text-2xl font-black text-gray-800 uppercase tracking-tight">Acceso Restringido</h2>
        </div>
        <form onSubmit={handleLogin} className="space-y-6">
          <div className="relative">
            <input 
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full p-4 bg-gray-50 border rounded-2xl outline-none font-bold text-center tracking-widest text-lg transition-all ${error ? 'border-red-500 bg-red-50 text-red-600' : 'border-gray-100 focus:border-amber-500'}`}
              placeholder="PIN"
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1">
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <button type="submit" className="w-full bg-black text-white py-4 rounded-xl font-black uppercase tracking-widest text-xs hover:bg-amber-600 transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95"><LogIn size={16} /> Entrar</button>
        </form>
        <button onClick={onBack} className="w-full text-center text-[10px] font-bold text-gray-400 hover:text-black uppercase tracking-widest">Volver al Inicio</button>
      </div>
    </div>
  );
}

function HomeSelector({ navigate }) {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-[#050505] text-white p-4 relative overflow-hidden">
      <div className="absolute inset-0 opacity-20 pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/dark-leather.png')]"></div>
      <div className="max-w-md w-full text-center space-y-12 relative z-10">
        <h1 className="text-6xl font-black tracking-tighter italic drop-shadow-lg text-white">4LIFE</h1>
        <div className="grid gap-4 w-full px-8">
          <button onClick={() => navigate('#/tv')} className="p-8 bg-[#111] border border-white/10 rounded-2xl hover:border-amber-600 hover:bg-[#151515] transition-all flex flex-col items-center gap-4 group shadow-2xl active:scale-95">
            <Tv className="w-12 h-12 text-amber-500 group-hover:scale-110 transition-transform" />
            <div className="space-y-1">
              <span className="font-black tracking-widest uppercase text-sm block">Modo TV (Público)</span>
              <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider block">Visualización de Galería</span>
            </div>
          </button>
          <button onClick={() => navigate('#/admin')} className="p-4 flex items-center justify-center gap-3 text-gray-500 hover:text-white transition-all group rounded-xl border border-transparent hover:border-white/5 hover:bg-white/5 active:scale-95">
            <Settings className="w-4 h-4 group-hover:rotate-90 transition-transform" />
            <span className="text-xs tracking-widest uppercase font-bold">Panel Administrativo</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function AdminPanel({ user, onBack }) {
  const [people, setPeople] = useState([]);
  const [rankPins, setRankPins] = useState({});
  const [globalConfig, setGlobalConfig] = useState({ bgUrl: '', pcPinUrl: DEFAULT_PC_PIN });
  const [tab, setTab] = useState('people'); 
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({ distId: '', name: '', rank: 'builder', photoUrl: '', city: '', bio: '', isPC: false });
  const [editingId, setEditingId] = useState(null);
  const [expandedRanks, setExpandedRanks] = useState({});
  const [loadingImage, setLoadingImage] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [csvReview, setCsvReview] = useState(null); // { updates: [], new: [] }

  useEffect(() => {
    if (!user) return;
    const peopleRef = collection(db, 'artifacts', appId, 'public', 'data', 'recognitions');
    const pinsRef = collection(db, 'artifacts', appId, 'public', 'data', 'rank_pins');
    const configRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'general');

    const unsubPeople = onSnapshot(peopleRef, (s) => setPeople(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))));
    const unsubPins = onSnapshot(pinsRef, (s) => { const p = {}; s.docs.forEach(d => p[d.id] = d.data().url); setRankPins(p); });
    const unsubConfig = onSnapshot(configRef, (s) => { if (s.exists()) setGlobalConfig(s.data()); });
    return () => { unsubPeople(); unsubPins(); unsubConfig(); };
  }, [user]);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
  };

  const filteredPeople = useMemo(() => {
    if (!searchTerm) return people;
    const low = searchTerm.toLowerCase();
    return people.filter(p => p.name?.toLowerCase().includes(low) || p.distId?.toString().includes(low));
  }, [people, searchTerm]);

  const toggleRankExpand = (rankId) => setExpandedRanks(prev => ({ ...prev, [rankId]: !prev[rankId] }));

  const handleFileUpload = async (e, targetField) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoadingImage(true);
    try {
      let compressedBase64;
      if (targetField === 'globalBg') {
        compressedBase64 = await compressImage(file, 1920, 0.75, 'image/jpeg');
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'config', 'general'), { ...globalConfig, bgUrl: compressedBase64 }, { merge: true });
        showNotification("Fondo actualizado correctamente");
      } else if (targetField === 'pcPin') {
        compressedBase64 = await compressImage(file, 512, 1, 'image/png');
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'config', 'general'), { ...globalConfig, pcPinUrl: compressedBase64 }, { merge: true });
        showNotification("Pin PC actualizado");
      } else if (targetField === 'formPhoto') {
        compressedBase64 = await compressImage(file, 800, 0.8, 'image/jpeg');
        setFormData(prev => ({ ...prev, photoUrl: compressedBase64 }));
      } else {
        compressedBase64 = await compressImage(file, 512, 1, 'image/png');
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'rank_pins', targetField), { url: compressedBase64 });
        showNotification(`Pin de ${RANKS.find(r=>r.id===targetField)?.label} actualizado`);
      }
    } catch (err) { 
        showNotification("Error al procesar imagen", "error");
    } finally { 
        setLoadingImage(false); 
    }
  };

  const handleCSVUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const rows = event.target.result.split(/\r?\n/).filter(r => r.trim() !== '');
      const delimiter = rows[0].includes(';') ? ';' : ',';
      
      const pendingNew = [];
      const pendingUpdates = [];

      rows.slice(1).forEach(row => {
        const cols = row.split(delimiter).map(c => c.trim());
        if (!cols[0] || !cols[1]) return;
        
        const rawRank = (cols[2] || 'builder').toLowerCase();
        const finalRank = RANKS.find(r => r.id === rawRank || r.label.toLowerCase() === rawRank)?.id || 'builder';
        const isPC = ['true','si','yes','1'].includes((cols[6]||'').toLowerCase());
        
        const newData = { 
          distId: cols[0], 
          name: cols[1], 
          rank: finalRank, 
          city: cols[3]||'', 
          bio: cols[4]||'', 
          photoUrl: cols[5]||'', 
          isPC,
          createdAt: serverTimestamp() 
        };

        const existingPerson = people.find(p => p.distId === newData.distId);

        if (existingPerson) {
          // Detectar cambios (principalmente rango o PC, pero guardamos todo el objeto nuevo)
          if (existingPerson.rank !== newData.rank || existingPerson.isPC !== newData.isPC) {
             pendingUpdates.push({ current: existingPerson, new: newData });
          }
        } else {
          pendingNew.push(newData);
        }
      });
      
      e.target.value = null;

      if (pendingUpdates.length > 0) {
        setCsvReview({ updates: pendingUpdates, new: pendingNew });
      } else if (pendingNew.length > 0) {
        await batchCreate(pendingNew);
      } else {
        showNotification("No se encontraron registros nuevos ni actualizaciones", "error");
      }
    };
    reader.readAsText(file);
  };

  const batchCreate = async (records) => {
      const batch = writeBatch(db);
      const folksRef = collection(db, 'artifacts', appId, 'public', 'data', 'recognitions');
      records.forEach(rec => {
          const docRef = doc(folksRef);
          batch.set(docRef, rec);
      });
      await batch.commit();
      showNotification(`${records.length} registros creados exitosamente`);
      setCsvReview(null);
  };

  const confirmCsvUpdates = async (applyUpdates) => {
    if (!csvReview) return;
    
    // Primero crear los nuevos
    if (csvReview.new.length > 0) {
       await batchCreate(csvReview.new);
    }

    // Luego aplicar actualizaciones si el usuario confirmó
    if (applyUpdates && csvReview.updates.length > 0) {
       const batch = writeBatch(db);
       const folksRef = collection(db, 'artifacts', appId, 'public', 'data', 'recognitions');
       csvReview.updates.forEach(upd => {
          // Mantener ID original, actualizar datos
          const docRef = doc(folksRef, upd.current.id);
          // Mezclar datos nuevos pero preservando foto si el CSV no trae foto
          const finalData = { ...upd.new, updatedAt: serverTimestamp() };
          if (!finalData.photoUrl && upd.current.photoUrl) finalData.photoUrl = upd.current.photoUrl; 
          
          batch.update(docRef, finalData);
       });
       await batch.commit();
       showNotification(`${csvReview.updates.length} registros actualizados`);
    } else if (csvReview.new.length === 0) {
        showNotification("Operación cancelada", "error");
    }
    
    setCsvReview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return; 

    // VALIDACIÓN DE DUPLICADOS
    const folksRef = collection(db, 'artifacts', appId, 'public', 'data', 'recognitions');
    const q = query(folksRef, where("distId", "==", formData.distId));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
        const existingDoc = querySnapshot.docs[0];
        // Si estamos creando (editingId null) y existe -> Error
        // Si estamos editando, y el ID encontrado no es el mismo documento -> Error
        if (!editingId || (editingId && existingDoc.id !== editingId)) {
            showNotification(`El ID ${formData.distId} ya pertenece a "${existingDoc.data().name}"`, "error");
            return;
        }
    }

    try {
        if (editingId) {
            await updateDoc(doc(folksRef, editingId), { ...formData, updatedAt: serverTimestamp() });
            showNotification("Registro actualizado correctamente");
        } else {
            await addDoc(folksRef, { ...formData, createdAt: serverTimestamp() });
            showNotification("Líder agregado correctamente");
        }
        setFormData({ distId: '', name: '', rank: 'builder', photoUrl: '', city: '', bio: '', isPC: false });
        setEditingId(null);
    } catch (err) {
        console.error("Error al guardar:", err);
        showNotification("Error al guardar cambios", "error");
    }
  };

  const confirmDelete = async () => {
    if (!user || !deletingId) return;
    try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'recognitions', deletingId));
        showNotification("Registro eliminado");
    } catch (err) {
        console.error("Error al eliminar:", err);
        showNotification("Error al eliminar", "error");
    } finally {
        setDeletingId(null);
    }
  };

  const toggleHidden = async (person) => {
    if (!user) return;
    try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'recognitions', person.id), { hidden: !person.hidden });
        showNotification(person.hidden ? "Registro visible nuevamente" : "Registro ocultado");
    } catch (err) {
        console.error("Error al ocultar:", err);
    }
  };

  const isGoldPlus = useMemo(() => RANKS.findIndex(r => r.id === formData.rank) >= GOLD_START_INDEX, [formData.rank]);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 pb-20 relative">
      {notification && <Toast message={notification.message} type={notification.type} onClose={() => setNotification(null)} />}

      <div className="flex flex-col md:flex-row justify-between items-center bg-white p-6 rounded-3xl shadow-sm border border-gray-100 gap-6">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-3 bg-gray-50 rounded-2xl hover:bg-black hover:text-white transition-all"><ChevronLeft size={20} /></button>
          <div><h2 className="font-black uppercase tracking-tighter text-xl text-gray-800">Panel de Control</h2><p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest text-amber-600">Gestión de Reconocimientos</p></div>
        </div>
        <div className="flex items-center bg-gray-50 p-1.5 rounded-2xl border border-gray-100">
           {['people', 'pins', 'config'].map(t => (
             <button key={t} onClick={() => setTab(t)} className={`px-6 py-3 rounded-xl text-xs font-black transition-all uppercase tracking-widest ${tab === t ? 'bg-white shadow-sm text-black' : 'text-gray-400'}`}>
               {t === 'people' ? 'Líderes' : t === 'pins' ? 'Pines' : 'Escenario'}
             </button>
           ))}
        </div>
      </div>
      
      {loadingImage && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
          <div className="bg-white p-6 rounded-2xl flex flex-col items-center gap-4 animate-in zoom-in">
            <Loader2 className="animate-spin text-amber-500" size={32} /><p className="font-bold text-xs uppercase tracking-widest">Procesando...</p>
          </div>
        </div>
      )}

      {/* MODAL ELIMINAR */}
      {deletingId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm p-4">
          <div className="bg-white p-8 rounded-3xl max-w-md w-full space-y-6 animate-in zoom-in text-center shadow-2xl">
            <div className="p-4 bg-red-50 rounded-full w-20 h-20 flex items-center justify-center mx-auto animate-bounce">
               <AlertTriangle className="text-red-500 w-10 h-10" />
            </div>
            <h3 className="font-black uppercase text-gray-800 text-xl tracking-tight">¿Eliminar Registro?</h3>
            <p className="text-gray-600 text-sm font-medium leading-relaxed">Esta acción es irreversible y eliminará el reconocimiento de forma permanente.</p>
            <div className="flex gap-4 pt-4">
              <button onClick={() => setDeletingId(null)} className="flex-1 py-4 bg-gray-50 text-gray-800 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-100 transition-all">Cancelar</button>
              <button onClick={confirmDelete} className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-red-600 transition-all flex items-center justify-center gap-2"><Trash2 size={16} /> Eliminar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CSV UPDATES */}
      {csvReview && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] max-w-2xl w-full max-h-[80vh] flex flex-col animate-in zoom-in shadow-2xl overflow-hidden">
             <div className="p-8 border-b bg-gray-50 flex justify-between items-center">
                <div>
                   <h3 className="font-black uppercase text-gray-800 text-xl tracking-tight">Actualizaciones Detectadas</h3>
                   <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-1">Se encontraron {csvReview.updates.length} usuarios existentes con nueva información</p>
                </div>
                <div className="p-3 bg-amber-100 text-amber-600 rounded-xl"><AlertCircle size={24} /></div>
             </div>
             
             <div className="flex-1 overflow-y-auto p-8 space-y-4">
                {csvReview.updates.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden"><img src={item.current.photoUrl || 'https://via.placeholder.com/150'} className="w-full h-full object-cover" /></div>
                            <div>
                                <p className="font-black text-gray-800 text-sm">{item.current.name}</p>
                                <p className="text-[10px] font-bold text-gray-400">ID: {item.current.distId}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-bold">
                            <div className="text-right">
                                <span className="block text-gray-400 uppercase tracking-wider">{RANKS.find(r=>r.id===item.current.rank)?.label}</span>
                            </div>
                            <ArrowRight size={16} className="text-amber-500" />
                            <div className="text-left">
                                <span className="block text-green-600 uppercase tracking-wider">{RANKS.find(r=>r.id===item.new.rank)?.label}</span>
                            </div>
                        </div>
                    </div>
                ))}
             </div>

             <div className="p-6 border-t bg-white flex flex-col md:flex-row gap-4">
                 <button onClick={() => setCsvReview(null)} className="flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-gray-200 transition-all">Cancelar</button>
                 <button onClick={() => confirmCsvUpdates(false)} className="flex-1 py-4 bg-gray-800 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-black transition-all">Solo Crear Nuevos ({csvReview.new.length})</button>
                 <button onClick={() => confirmCsvUpdates(true)} className="flex-1 py-4 bg-amber-500 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-amber-600 transition-all shadow-lg shadow-amber-200">Actualizar Todo</button>
             </div>
          </div>
        </div>
      )}


      {tab === 'config' && (
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 grid md:grid-cols-2 gap-12">
           <div className="space-y-8">
              <div className="space-y-4">
                <h3 className="font-black uppercase tracking-tight text-gray-800 flex items-center gap-3"><Palette className="text-amber-500" /> Fondo Global</h3>
                <label className="cursor-pointer bg-black text-white px-10 py-4 rounded-2xl font-black text-[10px] uppercase block text-center hover:bg-amber-600 transition-all shadow-xl">Cambiar Fondo<input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'globalBg')} /></label>
              </div>
              <div className="space-y-4">
                <h3 className="font-black uppercase tracking-tight text-gray-800 flex items-center gap-3"><Award className="text-amber-500" /> Pin President's Club</h3>
                <div className="flex items-center gap-6 p-6 bg-gray-50 rounded-3xl border border-gray-100">
                  <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center border overflow-hidden"><img src={globalConfig.pcPinUrl || DEFAULT_PC_PIN} className="w-full h-full object-contain p-2" alt="Pin PC" /></div>
                  <label className="flex-1 cursor-pointer bg-white border px-6 py-3 rounded-xl font-bold text-[10px] uppercase text-center hover:bg-black hover:text-white transition-all">Cambiar Pin PC<input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'pcPin')} /></label>
                </div>
              </div>
           </div>
           <div className="w-full h-full min-h-[300px] rounded-[2rem] overflow-hidden border bg-black relative shadow-2xl">
              <ImageWithSkeleton src={globalConfig.bgUrl} className="w-full h-full object-cover opacity-60" alt="Previsualización" />
           </div>
        </div>
      )}

      {tab === 'pins' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
          {RANKS.map(rank => (
            <div key={rank.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col gap-6 hover:border-amber-200 transition-all">
              <div className="flex items-center justify-between">
                <div><p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Pin Oficial</p><h4 className="font-black text-gray-800 uppercase text-sm">{rank.label}</h4></div>
                <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center border border-gray-100 overflow-hidden">
                    {rankPins[rank.id] ? <ImageWithSkeleton src={rankPins[rank.id]} className="w-full h-full object-contain p-2" alt="Pin" /> : <Award className="text-gray-200" size={24} />}
                </div>
              </div>
              <label className="w-full cursor-pointer bg-gray-50 border rounded-2xl px-4 py-3 text-[10px] font-black text-gray-400 text-center hover:bg-black hover:text-white transition-all uppercase tracking-widest">Cargar PNG<input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, rank.id)} /></label>
            </div>
          ))}
        </div>
      )}

      {tab === 'people' && (
        <div className="grid lg:grid-cols-[400px_1fr] gap-10 items-start">
          <div className="space-y-8 sticky top-8">
            <div className="bg-white p-2 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-3">
               <div className="p-3 bg-gray-50 rounded-2xl text-gray-400"><Search size={18} /></div>
               <input className="flex-1 bg-transparent text-sm font-medium outline-none text-gray-800" placeholder="Buscar..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>

            <form onSubmit={handleSubmit} className="bg-white p-8 rounded-[2.5rem] shadow-xl space-y-6 border border-gray-100">
              <h3 className="font-black uppercase text-gray-800 tracking-tight flex items-center gap-3 border-b pb-4"><Users className="text-amber-500" size={20} /> {editingId ? 'Editar Líder' : 'Nuevo Registro'}</h3>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                     <label className="text-[10px] font-black uppercase text-gray-400 ml-2">ID Distribuidor</label>
                     <input className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none font-bold text-sm" placeholder="1234567" value={formData.distId} onChange={e => setFormData({...formData, distId: e.target.value})} required />
                  </div>
                  {isGoldPlus && (
                    <div className="w-24 flex flex-col items-center justify-center p-2 bg-gray-50 border border-gray-100 rounded-2xl">
                        <label className="text-[9px] font-black uppercase text-amber-600 mb-1">P. Club</label>
                        <button type="button" onClick={() => setFormData({...formData, isPC: !formData.isPC})} className={`p-2 rounded-full transition-all ${formData.isPC ? 'text-amber-600 bg-amber-50' : 'text-gray-300'}`}><CheckCircle size={24} /></button>
                    </div>
                  )}
                </div>
                <div>
                   <label className="text-[10px] font-black uppercase text-gray-400 ml-2">Nombre Completo</label>
                   <input className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none font-bold text-sm" placeholder="Nombre Apellido" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                     <label className="text-[10px] font-black uppercase text-gray-400 ml-2">Rango</label>
                     <select className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none font-bold text-xs" value={formData.rank} onChange={e => setFormData({...formData, rank: e.target.value})}>
                        {RANKS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                     </select>
                  </div>
                  <div>
                     <label className="text-[10px] font-black uppercase text-gray-400 ml-2">Ciudad</label>
                     <input className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none font-bold text-xs" placeholder="Ciudad" value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} />
                  </div>
                </div>
                {isGoldPlus && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-amber-600 ml-2">Bio / Frase</label>
                    <textarea className="w-full p-4 bg-amber-50/30 border border-amber-100 rounded-2xl h-24 text-sm outline-none resize-none" value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})} />
                  </div>
                )}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-amber-600 ml-2">Foto (URL o Carga)</label>
                    <div className="flex items-center gap-2 p-2 bg-gray-50 border border-gray-100 rounded-2xl">
                        <div className="p-2 text-gray-400"><Link size={16} /></div>
                        <input className="flex-1 bg-transparent text-sm font-medium outline-none text-gray-800" placeholder="https://ejemplo.com/foto.jpg" value={formData.photoUrl} onChange={e => setFormData({...formData, photoUrl: e.target.value})} />
                    </div>
                    <label className="cursor-pointer bg-white border-2 border-dashed border-gray-100 rounded-2xl py-4 px-4 text-xs font-black block text-center text-gray-400 hover:border-amber-300">
                        {formData.photoUrl && formData.photoUrl.startsWith('data:') ? 'Foto Lista ✓' : 'O Cargar Archivo'}
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'formPhoto')} />
                    </label>
                </div>
              </div>
              <button type="submit" className="w-full bg-black text-white py-5 rounded-2xl font-black uppercase shadow-xl hover:bg-amber-600 transition-all tracking-widest text-xs">Guardar</button>
            </form>

            <div className="bg-white border-2 border-dashed border-amber-200 p-8 rounded-[2.5rem] text-center space-y-6">
                <div className="flex flex-col items-center gap-4"><FileUp size={32} className="text-amber-600" /><h4 className="font-black text-gray-800 uppercase text-xs">Carga CSV</h4></div>
                <label className="cursor-pointer bg-amber-600 text-white py-4 px-8 rounded-2xl font-black text-[10px] uppercase block hover:bg-black transition-all shadow-xl">Seleccionar CSV<input type="file" accept=".csv" onChange={handleCSVUpload} className="hidden" /></label>
                <p className="text-[9px] text-gray-400">ID, Nombre, Rango, Ciudad, Bio, Foto, EsPC</p>
            </div>
          </div>

          <div className="space-y-6">
            {RANKS.slice().reverse().map(rank => {
              const folks = filteredPeople.filter(p => p.rank === rank.id);
              if (folks.length === 0) return null;
              const isExpanded = searchTerm ? true : (expandedRanks[rank.id] === true);
              return (
                <div key={rank.id} className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden transition-all">
                  <button onClick={() => toggleRankExpand(rank.id)} className="w-full flex items-center justify-between p-6 bg-gray-50/30 border-b">
                    <div className="flex items-center gap-4"><div className="w-4 h-4 rounded-full" style={{ backgroundColor: rank.color }}></div><h4 className="font-black text-gray-800 uppercase text-xs tracking-widest">{rank.label}</h4><span className="text-[10px] font-black bg-white border px-3 py-1.5 rounded-full text-gray-400 shadow-sm">{folks.length}</span></div>
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {isExpanded && (
                    <div className="p-4 grid md:grid-cols-2 gap-4 bg-white/50">
                      {folks.map(p => (
                        <div key={p.id} className={`p-5 rounded-3xl border border-gray-50 flex items-center justify-between bg-white group hover:border-amber-200 transition-all shadow-sm ${p.hidden ? 'opacity-50 bg-gray-100' : ''}`}>
                          <div className="flex items-center gap-4">
                            <ImageWithSkeleton src={p.photoUrl || 'https://via.placeholder.com/150'} className="w-14 h-14 rounded-2xl shadow-sm" alt="Perfil" />
                            <div className="leading-tight"><p className="font-black text-gray-800 text-sm">{p.name}</p><p className="text-[9px] font-black uppercase text-amber-600 mt-1">ID: {p.distId}</p></div>
                          </div>
                          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                            <button onClick={() => toggleHidden(p)} className="p-3 bg-gray-50 rounded-2xl hover:bg-black hover:text-white transition-all" title={p.hidden ? "Mostrar" : "Ocultar"}>{p.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                            <button onClick={() => { setEditingId(p.id); setFormData(p); }} className="p-3 bg-gray-50 rounded-2xl hover:bg-black hover:text-white transition-all"><Edit2 size={16} /></button>
                            <button onClick={() => setDeletingId(p.id)} className="p-3 bg-gray-50 rounded-2xl hover:bg-red-500 hover:text-white transition-all"><Trash2 size={16} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function TVPlayer({ user, onBack }) {
  const [people, setPeople] = useState([]);
  const [rankPins, setRankPins] = useState({});
  const [globalConfig, setGlobalConfig] = useState({ bgUrl: '', pcPinUrl: DEFAULT_PC_PIN });
  const [currentPage, setCurrentPage] = useState(0);
  const [animState, setAnimState] = useState('enter');
  const [subPhase, setSubPhase] = useState('identity');

  useEffect(() => {
    if (!user) return;
    const peopleRef = collection(db, 'artifacts', appId, 'public', 'data', 'recognitions');
    const pinsRef = collection(db, 'artifacts', appId, 'public', 'data', 'rank_pins');
    const configRef = doc(db, 'artifacts', appId, 'public', 'data', 'config', 'general');

    const unsubPeople = onSnapshot(peopleRef, (s) => {
      const data = s.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(p => !p.hidden);
      const sorted = data.sort((a, b) => {
        const rA = RANKS.findIndex(r => r.id === a.rank);
        const rB = RANKS.findIndex(r => r.id === b.rank);
        if (rA !== rB) return rA - rB;
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      });
      setPeople(sorted);
    });
    const unsubPins = onSnapshot(pinsRef, (s) => { const p = {}; s.docs.forEach(d => p[d.id] = d.data().url); setRankPins(p); });
    const unsubConfig = onSnapshot(configRef, (s) => { if (s.exists()) setGlobalConfig(s.data()); });
    return () => { unsubPeople(); unsubPins(); unsubConfig(); };
  }, [user]);

  const pages = useMemo(() => {
    if (people.length === 0) return [];
    const items = [];
    RANKS.forEach((rank, rIdx) => {
      const folks = people.filter(p => p.rank === rank.id);
      if (folks.length > 0) {
        items.push({ type: 'transition', rank, id: `transition-${rank.id}` });
        const isHighRank = rIdx >= GOLD_START_INDEX;
        const isSilverMode = rIdx >= SILVER_START_INDEX && rIdx < GOLD_START_INDEX;
        if (isHighRank) {
          folks.forEach((person, pIdx) => items.push({ type: 'premium', rank, items: [person], isFirst: pIdx === 0, isLast: pIdx === folks.length - 1, id: person.id }));
        } else if (isSilverMode) {
          folks.forEach((person, pIdx) => items.push({ type: 'silver', rank, items: [person], isFirst: pIdx === 0, isLast: pIdx === folks.length - 1, id: person.id }));
        } else {
          for (let i = 0; i < folks.length; i += 2) {
            const pageItems = folks.slice(i, i + 2);
            const page = { type: 'gallery', rank, items: pageItems, id: `gallery-${rank.id}-${i}` };
            if (i === 0) page.isFirst = true;
            if (i + 2 >= folks.length) page.isLast = true;
            items.push(page);
          }
        }
      }
    });
    return items;
  }, [people]);

  useEffect(() => {
    if (pages.length === 0) return;
    const currentData = pages[currentPage];
    let duration = ANIMATION_DURATION;
    if (currentData.type === 'transition') duration = TRANSITION_DURATION;
    else if (currentData.type === 'premium') duration = PREMIUM_DURATION;
    else if (currentData.type === 'silver') duration = SILVER_DURATION;
    
    // Forzar reinicio de estado
    setAnimState('enter'); 
    setSubPhase('identity');
    
    const timerDisplay = setTimeout(() => {
      setAnimState('display');
    }, 200); 
    
    let phaseTimer;
    if (currentData.type === 'premium') phaseTimer = setTimeout(() => setSubPhase('quote'), duration / 2);
    
    const timerExit = setTimeout(() => {
      setAnimState('exit');
    }, duration - 1000); 
    
    const timerNext = setTimeout(() => { 
      setCurrentPage(prev => (prev + 1) % pages.length); 
    }, duration);

    return () => { clearTimeout(timerDisplay); clearTimeout(phaseTimer); clearTimeout(timerExit); clearTimeout(timerNext); };
  }, [currentPage, pages.length]);

  if (pages.length === 0) return <div className="h-screen bg-black flex items-center justify-center text-white italic tracking-widest animate-pulse uppercase text-center px-4">Cargando Sala...</div>;
  const currentData = pages[currentPage];
  const currentPin = rankPins[currentData.rank.id];
  const { isFirst, isLast } = currentData;

  return (
    <div className="relative h-screen w-full bg-[#030303] overflow-hidden cursor-none">
      <div className="absolute bottom-8 right-8 z-[100] group opacity-10 hover:opacity-100 transition-opacity">
        <button onClick={onBack} className="p-3 rounded-full bg-white/5 text-white/40 hover:text-white transition-all"><ArrowLeft size={16} /></button>
      </div>
      <div className="absolute inset-0 z-0" style={{ backgroundImage: globalConfig.bgUrl ? `url('${globalConfig.bgUrl}')` : `url('https://www.transparenttextures.com/patterns/dark-leather.png')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/95"></div>
      </div>

      {/* TRANSICIÓN DE RANGO */}
      {currentData.type === 'transition' && (
        <div key={`rank-${currentPage}`} className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className={`absolute w-full h-[28%] bg-white shadow-2xl flex items-center justify-center transition-all duration-[1200ms] ease-[cubic-bezier(0.23,1,0.32,1)] transform ${animState === 'enter' ? 'translate-x-[100vw]' : animState === 'exit' ? '-translate-x-[100vw]' : 'translate-x-0'}`}>
            <div className={`flex items-center gap-16 transition-opacity duration-500 ${animState === 'display' ? 'opacity-100' : 'opacity-0'}`}>
               {/* REDUCCIÓN DE TAMAÑO: Pin w-52 y Texto text-7xl */}
               <div className="w-52 h-52 transform scale-110">{currentPin && <img src={currentPin} className="w-full h-full object-contain" alt="Pin" />}</div>
               <div className="space-y-2">
                 <p className="text-gray-400 font-bold tracking-[0.4em] text-xs uppercase">Reconocimiento</p>
                 <h2 className="text-gray-800 font-black text-7xl uppercase tracking-tighter leading-none">{currentData.rank.label}</h2>
               </div>
            </div>
          </div>
        </div>
      )}

      {/* HORIZONTAL (PREMIUM/SILVER): CINTA PERSISTENTE + CONTENIDO DESLIZANTE CON ESTRUCTURA ANTERIOR */}
      {(currentData.type === 'premium' || currentData.type === 'silver') && (
        <div className="absolute inset-0 flex items-center justify-center z-10 overflow-hidden">
          {/* CINTA */}
          <div className={`absolute w-full h-[50%] bg-white shadow-2xl transition-all duration-[1000ms] ease-[cubic-bezier(0.23,1,0.32,1)] transform ${
             animState === 'enter' 
                ? (isFirst ? 'translate-x-[100vw]' : 'translate-x-0') 
                : animState === 'exit' 
                    ? (isLast ? '-translate-x-[100vw]' : 'translate-x-0') 
                    : 'translate-x-0'
          }`}></div>
          
          {/* CONTENIDO CENTRADO CON ANCHO MÁXIMO 60VW */}
          <div key={`content-${currentPage}`} className={`relative w-full max-w-[60vw] h-full flex items-center justify-center transition-all duration-[1000ms] ease-[cubic-bezier(0.23,1,0.32,1)] transform ${animState === 'enter' ? 'translate-x-[100vw]' : animState === 'exit' ? '-translate-x-[100vw]' : 'translate-x-0'}`}>
            {currentData.items.map(person => (
               <div key={`${person.id}-${currentPage}`} className="flex items-center gap-16 w-full max-w-full h-[70%]">
                  {/* FOTO - Tamaño fijo */}
                  <div className="w-[340px] aspect-[4/5] bg-gray-50 shadow-2xl overflow-hidden rounded-[2.5rem] border-[6px] border-white shrink-0 shadow-black/20"><ImageWithSkeleton src={person.photoUrl} className="w-full h-full" alt="Perfil" /></div>
                  
                  {/* TEXTO - Ocupando espacio restante, con flex-1 y min-w-0 para permitir wrap */}
                  <div className="flex-1 flex flex-col justify-center min-h-[300px] relative max-h-full min-w-0">
                      <div className={`flex flex-col justify-center space-y-8 transition-all duration-[700ms] ${currentData.type !== 'premium' || subPhase === 'identity' ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-8 pointer-events-none'}`}>
                          <div className="flex items-center gap-6"><div className="w-20 h-20">{currentPin && <img src={currentPin} className="w-full h-full object-contain" alt="Pin" />}</div>{person.isPC && <div className="w-20 h-20"><img src={globalConfig.pcPinUrl || DEFAULT_PC_PIN} className="w-full h-full object-contain" alt="Pin PC" /></div>}</div>
                          <h2 className="text-5xl text-gray-800 uppercase tracking-tighter font-black leading-tight break-words">{person.name}</h2>
                          {person.city && <p className="text-gray-400 font-bold tracking-[0.3em] uppercase text-sm">{person.city}</p>}
                      </div>
                      {currentData.type === 'premium' && (
                          <div className={`absolute inset-0 flex flex-col justify-center transition-all duration-[700ms] ${subPhase === 'quote' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
                              <div className="w-full border-l-4 border-amber-500 pl-8"><p className="text-gray-600 italic font-light text-2xl leading-snug">"{person.bio || 'Líder de visión extraordinaria.'}"</p></div>
                          </div>
                      )}
                  </div>
               </div>
            ))}
          </div>
        </div>
      )}

      {/* VERTICAL (GALLERY) */}
      {currentData.type === 'gallery' && (
        <div className="absolute inset-0 flex items-center justify-center z-10 overflow-hidden">
          
          {/* PIN CENTRAL */}
          {currentPin && currentData.items.length > 1 && (
            <div className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-32 h-32 transition-all duration-700 ${animState === 'enter' && isFirst ? 'scale-0 opacity-0' : animState === 'exit' && isLast ? 'scale-0 opacity-0' : 'scale-100 opacity-100'}`}>
               <img src={currentPin} className="w-full h-full object-contain drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)]" alt="Central Pin" />
            </div>
          )}

          <div className="flex items-center justify-center gap-40 h-full w-full px-12">
            {currentData.items.map((person, idx) => (
                <div key={`${person.id}-${currentPage}`} className="relative w-full max-w-[420px] h-full flex flex-col items-center">
                    {/* CINTA */}
                    <div className={`absolute inset-y-0 w-full bg-white shadow-2xl transition-all duration-[1000ms] ease-[cubic-bezier(0.23,1,0.32,1)] transform ${
                         animState === 'enter' 
                            ? (isFirst ? '-translate-y-full' : 'translate-y-0') 
                            : animState === 'exit' 
                                ? (isLast ? 'translate-y-full' : 'translate-y-0') 
                                : 'translate-y-0'
                    }`}></div>
                    
                    {/* CONTENIDO */}
                    <div className={`relative z-20 w-full h-full flex flex-col items-center justify-center p-8 transition-all duration-[1000ms] ease-[cubic-bezier(0.23,1,0.32,1)] transform ${animState === 'enter' ? '-translate-y-full' : animState === 'exit' ? 'translate-y-full' : 'translate-y-0'}`}>
                        <div className="w-full aspect-[4/5] bg-gray-50 shadow-2xl overflow-hidden mb-8 rounded-[2rem] border-4 border-white">
                            <ImageWithSkeleton src={person.photoUrl} className="w-full h-full" alt="Perfil" />
                        </div>
                        <div className="text-center px-4 space-y-2">
                            <h2 className="text-2xl text-gray-800 font-black uppercase tracking-tight leading-tight">{person.name}</h2>
                            <p className="text-gray-400 font-bold tracking-[0.2em] text-[10px] uppercase">{person.city}</p>
                        </div>
                    </div>
                </div>
            ))}
          </div>
        </div>
      )}
      
      {/* BARRA DE PROGRESO */}
      <div className="absolute bottom-0 left-0 w-full h-1 bg-white/5 z-50">
        <div className="h-full bg-amber-600/50 transition-all ease-linear" style={{ width: animState === 'enter' ? '0%' : '100%', transitionDuration: `${currentData.type === 'transition' ? TRANSITION_DURATION : (currentData.type === 'premium' ? PREMIUM_DURATION : (currentData.type === 'silver' ? SILVER_DURATION : ANIMATION_DURATION))}ms` }} />
      </div>
    </div>
  );
}