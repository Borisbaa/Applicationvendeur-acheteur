/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './components/AuthContext';
import { Toaster, toast } from 'react-hot-toast';
import { 
  Search, 
  ShoppingBag, 
  User as UserIcon, 
  MessageSquare, 
  Plus, 
  ChevronRight,
  QrCode,
  LogOut,
  Tag,
  Store as StoreIcon,
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  Check,
  ShoppingCart,
  Trash2,
  PlusCircle,
  MinusCircle,
  CreditCard,
  Printer,
  X,
  Phone,
  Mail
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from './lib/firebase';
import { collection, query, getDocs, where, limit, addDoc, serverTimestamp, orderBy, setDoc, doc, updateDoc, getDoc } from 'firebase/firestore';
import { Product, UserProfile, Order, Cart, CartItem, Store } from './types';
import { QRCodeSVG } from 'qrcode.react';
import { getProductRecommendations } from './services/geminiService';
import { cn } from './lib/utils';

// --- Components ---

const Navbar = ({ onViewChange, cartCount }: { onViewChange: (view: string) => void, cartCount: number }) => {
  const { user, profile, logout } = useAuth();
  
  return (
    <nav className="fixed bottom-0 left-0 right-0 glass px-6 py-4 flex justify-between items-center z-50 sm:top-0 sm:bottom-auto">
      <button onClick={() => onViewChange('home')} className="flex flex-col items-center gap-1 opacity-70 hover:opacity-100 transition-opacity">
        <ShoppingBag size={20} />
        <span className="text-[10px] uppercase font-medium tracking-widest">Marché</span>
      </button>
      <button onClick={() => onViewChange('cart')} className="flex flex-col items-center gap-1 opacity-70 hover:opacity-100 transition-opacity relative">
        <ShoppingCart size={20} />
        {cartCount > 0 && (
          <span className="absolute -top-2 -right-2 bg-brand-accent text-white text-[8px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
            {cartCount}
          </span>
        )}
        <span className="text-[10px] uppercase font-medium tracking-widest">Panier</span>
      </button>
      {profile?.role === 'seller' && (
         <button onClick={() => onViewChange('add-product')} className="bg-brand-primary p-3 rounded-full text-white -mt-10 soft-shadow sm:mt-0">
            <Plus size={24} />
         </button>
      )}
      <button onClick={() => onViewChange('orders')} className="flex flex-col items-center gap-1 opacity-70 hover:opacity-100 transition-opacity">
        <QrCode size={20} />
        <span className="text-[10px] uppercase font-medium tracking-widest">Commandes</span>
      </button>
      <button onClick={() => onViewChange('profile')} className="flex flex-col items-center gap-1 opacity-70 hover:opacity-100 transition-opacity">
        <UserIcon size={20} />
        <span className="text-[10px] uppercase font-medium tracking-widest">Profil</span>
      </button>
    </nav>
  );
};

const ProductCard: React.FC<{ product: Product, onClick: () => void, className?: string }> = ({ product, onClick, className }) => (
  <motion.div 
    layout
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    onClick={onClick}
    className={cn("bg-white rounded-3xl overflow-hidden soft-shadow cursor-pointer group", className)}
  >
    <div className="aspect-square relative overflow-hidden bg-brand-secondary/30">
      <img 
        src={product.imageUrls[0] || `https://picsum.photos/seed/${product.name}/400/400`} 
        alt={product.name}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        referrerPolicy="no-referrer"
      />
      <div className="absolute top-3 right-3 bg-white/80 backdrop-blur-sm px-2 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider">
        {product.category}
      </div>
    </div>
    <div className="p-4">
      <h3 className="text-lg leading-tight mb-1 truncate">{product.name}</h3>
      <p className="text-brand-primary font-display font-medium">{product.price} FCFA</p>
    </div>
  </motion.div>
);

const HomeView = ({ onProductSelect, onViewChange }: { onProductSelect: (p: Product) => void, onViewChange: (v: string) => void }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const { user } = useAuth();

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const q = query(collection(db, 'products'), limit(20));
        const querySnapshot = await getDocs(q);
        let docs = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
        
        // Auto-seed if empty for demo purposes AND user is logged in
        if (docs.length === 0 && user) {
          const seedProducts = [
            { name: "Tomates Fraîches", price: 500, category: "Alimentation", description: "Tomates bio récoltées le matin même.", sellerId: "demo-seller", imageUrls: ["https://picsum.photos/seed/tomato/400/400"], stock: 50, createdAt: serverTimestamp() },
            { name: "Savon Artisanal", price: 1200, category: "Beauté", description: "Savon au beurre de karité et coco.", sellerId: "demo-seller", imageUrls: ["https://picsum.photos/seed/soap/400/400"], stock: 20, createdAt: serverTimestamp() },
            { name: "Huile de Coco", price: 2500, category: "Beauté", description: "Huile pure pressée à froid.", sellerId: "demo-seller", imageUrls: ["https://picsum.photos/seed/coconut/400/400"], stock: 15, createdAt: serverTimestamp() },
            { name: "Maïs du Village", price: 300, category: "Alimentation", description: "Maïs jaune de qualité supérieure.", sellerId: "demo-seller", imageUrls: ["https://picsum.photos/seed/corn/400/400"], stock: 100, createdAt: serverTimestamp() }
          ];
          
          for (const p of seedProducts) {
            await addDoc(collection(db, 'products'), p);
          }
          
          const freshSnap = await getDocs(q);
          docs = freshSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
        }

        setProducts(docs);
        setLoading(false);

        if (user && docs.length > 0) {
          const recs = await getProductRecommendations("produits frais, cosmétiques bio", docs);
          setRecommendations(recs);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
        setLoading(false);
        // Fallback to empty if permissions fail initially
        setProducts([]);
      }
    };
    fetchProducts();
  }, [user]);

  if (loading) return <div className="flex justify-center items-center h-96">Chargement...</div>;

  return (
    <div className="pb-24 pt-6 px-6">
      <header className="mb-8">
        <h1 className="text-4xl mb-2">Découvrir</h1>
        <p className="text-brand-dark/60 font-medium">Trouvez les meilleurs produits locaux.</p>
      </header>

      <div className="relative mb-8">
        <input 
          type="text" 
          placeholder="Rechercher tomates, savons..."
          className="w-full bg-white rounded-2xl px-6 py-4 pl-12 soft-shadow border-none focus:ring-2 focus:ring-brand-primary transition-all outline-none"
        />
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-dark/30" size={20} />
      </div>

      <button 
        onClick={() => onViewChange('stores')}
        className="w-full bg-brand-secondary text-brand-primary p-6 rounded-3xl soft-shadow mb-10 flex items-center justify-between group"
      >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center">
                      <StoreIcon size={24} />
                    </div>
                    <div className="text-left">
                      <h3 className="font-bold">Explorer les Boutiques</h3>
                      <p className="text-xs opacity-60">Visitez les étals de vos vendeurs préférés.</p>
                    </div>
                  </div>
        <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
      </button>

      {recommendations.length > 0 && (
         <section className="mb-10">
            <h2 className="text-xl mb-4 flex items-center gap-2">
               <Tag size={18} className="text-brand-primary" />
               Recommandé pour vous
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
               {products.filter(p => recommendations.includes(p.name)).map(p => (
                  <div key={p.id} className="min-w-[200px]" onClick={() => onProductSelect(p)}>
                     <div className="aspect-[4/3] rounded-2xl overflow-hidden mb-2 soft-shadow">
                        <img src={p.imageUrls[0] || `https://picsum.photos/seed/${p.name}/400/300`} className="w-full h-full object-cover" alt={p.name} referrerPolicy="no-referrer" />
                     </div>
                     <h4 className="font-medium truncate">{p.name}</h4>
                  </div>
               ))}
            </div>
         </section>
      )}

      <section>
        <div className="flex justify-between items-end mb-6">
          <h2 className="text-2xl">Nouveautés</h2>
          <button className="text-brand-primary text-sm font-semibold flex items-center">
            Voir tout <ChevronRight size={14} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {products.map(p => (
            <ProductCard key={p.id} product={p} onClick={() => onProductSelect(p)} />
          ))}
        </div>
      </section>
    </div>
  );
};

const ProductDetailView = ({ product, onBack, onAddToCart }: { product: Product, onBack: () => void, onAddToCart: (p: Product) => void }) => {
  const { user, signIn } = useAuth();
  
  const handleOrder = async () => {
    if (!user) {
      toast("Veuillez vous connecter pour commander");
      signIn();
      return;
    }

    try {
      await addDoc(collection(db, 'orders'), {
        buyerId: user.uid,
        sellerId: product.sellerId,
        storeId: product.storeId,
        productIds: [product.id],
        status: 'pending',
        totalPrice: product.price,
        createdAt: serverTimestamp(),
      });
      toast.success("Commande passée ! Retrouvez-la dans vos commandes.");
    } catch (e) {
      toast.error("Erreur lors de la commande.");
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="min-h-screen bg-white pb-32"
    >
      <div className="relative h-[50vh]">
        <img 
          src={product.imageUrls[0] || `https://picsum.photos/seed/${product.name}/800/800`} 
          className="w-full h-full object-cover"
          alt={product.name}
          referrerPolicy="no-referrer"
        />
        <button 
          onClick={onBack}
          className="absolute top-6 left-6 bg-white/20 backdrop-blur-md p-3 rounded-full text-white hover:bg-white/40 transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
      </div>
      <div className="px-6 pt-8 -mt-10 relative bg-white rounded-t-[40px]">
        <div className="flex justify-between items-start mb-4">
          <div>
            <span className="text-xs uppercase font-bold text-brand-primary tracking-widest mb-2 block">{product.category}</span>
            <h1 className="text-3xl mb-1">{product.name}</h1>
          </div>
          <p className="text-2xl font-display font-bold">{product.price} FCFA</p>
        </div>
        
        <p className="text-brand-dark/60 leading-relaxed mb-10">
          {product.description || "Aucune description fournie pour ce produit local d'exception."}
        </p>

        <div className="flex flex-col gap-4">
          <button 
            onClick={() => onAddToCart(product)}
            className="w-full bg-brand-secondary/30 text-brand-primary py-4 rounded-2xl font-bold soft-shadow flex items-center justify-center gap-2"
          >
            <ShoppingCart size={20} /> Ajouter au panier
          </button>
          <button 
            onClick={handleOrder}
            className="w-full bg-brand-primary text-white py-4 rounded-2xl font-bold soft-shadow active:scale-95 transition-all"
          >
            Acheter maintenant
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const OrdersView = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);

  const fetchOrders = async () => {
    if (!user) return;
    const q = query(
      collection(db, 'orders'), 
      where('buyerId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
  }, [user]);

  const handleSimulatePayment = async (orderId: string) => {
    setLoading(true);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'completed',
        updatedAt: serverTimestamp()
      });
      toast.success("Paiement effectué !");
      setPayingOrder(null);
      await fetchOrders();
    } catch (e) {
      toast.error("Erreur de paiement.");
    } finally {
      setLoading(false);
    }
  };

  if (!user) return (
     <div className="p-10 text-center">
        <h2 className="text-2xl mb-4">Vos Commandes</h2>
        <p className="mb-6 opacity-60">Connectez-vous pour voir vos réservations et codes QR.</p>
        <button onClick={() => toast("Utilisez le menu profil pour vous connecter")} className="bg-brand-primary text-white px-8 py-3 rounded-xl">Connexion</button>
     </div>
  );

  return (
    <div className="px-6 pt-10 pb-32">
      <h1 className="text-3xl mb-8 font-display">Mes Commandes</h1>
      
      <div className="space-y-6">
        {orders.length === 0 ? (
          <p className="text-center opacity-50 py-20 italic">Aucune commande pour le moment.</p>
        ) : orders.map(order => (
          <div key={order.id} className="bg-white p-6 rounded-[32px] soft-shadow">
            <div className="flex justify-between items-start mb-4">
               <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-brand-primary mb-1">Cde #{order.id.slice(0,8)}</p>
                  <p className="text-xl font-bold font-display">{order.totalPrice} FCFA</p>
               </div>
               <span className={cn(
                  "px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest",
                  order.status === 'pending' ? "bg-brand-secondary text-brand-primary" : "bg-green-100 text-green-600"
               )}>
                  {order.status === 'pending' ? 'En attente' : 'Payé'}
               </span>
            </div>

            {order.status === 'pending' ? (
              <div className="flex flex-col items-center py-4">
                 <div className="bg-brand-soft p-6 rounded-[40px] mb-4 border-2 border-brand-primary/10">
                    <QRCodeSVG value={`easypay:${order.id}`} size={160} level="H" />
                 </div>
                 <p className="text-[10px] uppercase font-bold tracking-widest opacity-40 mb-6 text-center">Scannez pour payer par Mobile Money</p>
                 <button 
                   onClick={() => setPayingOrder(order)}
                   className="w-full bg-brand-primary text-white py-4 rounded-2xl font-bold soft-shadow flex items-center justify-center gap-2 hover:scale-[1.02] transition-transform"
                 >
                   <CreditCard size={20} /> Payer maintenant
                 </button>
              </div>
            ) : (
              <div className="bg-green-50/50 p-6 rounded-3xl border border-green-100 space-y-4">
                 <div className="flex items-center gap-3 text-green-600">
                    <Check size={20} />
                    <span className="font-bold text-sm">Paiement reçu</span>
                 </div>
                 <button 
                   onClick={() => toast.success("Imprimante non détectée. Reçu généré numériquement.")}
                   className="w-full bg-white border border-green-200 text-green-600 py-3 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2"
                 >
                    <Printer size={16} /> Voir le reçu
                 </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <AnimatePresence>
         {payingOrder && (
            <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-4">
               <motion.div 
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 onClick={() => setPayingOrder(null)}
                 className="absolute inset-0 bg-brand-dark/40 backdrop-blur-sm"
               />
               <motion.div 
                 initial={{ y: "100%" }}
                 animate={{ y: 0 }}
                 exit={{ y: "100%" }}
                 className="relative w-full max-w-sm bg-white rounded-t-[40px] sm:rounded-[40px] p-8 soft-shadow mx-auto"
               >
                  <button onClick={() => setPayingOrder(null)} className="absolute top-6 right-6 p-2 bg-brand-soft rounded-full opacity-60"><X size={20} /></button>
                  <div className="text-center mb-8">
                     <div className="w-16 h-16 bg-brand-secondary/30 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CreditCard size={32} className="text-brand-primary" />
                     </div>
                     <h3 className="text-2xl font-bold mb-1">Finaliser le paiement</h3>
                     <p className="opacity-60 text-sm">Montant total: <span className="font-bold text-brand-dark">{payingOrder.totalPrice} FCFA</span></p>
                  </div>

                  <div className="space-y-3 mb-8">
                     <button onClick={() => handleSimulatePayment(payingOrder.id)} className="w-full flex items-center gap-4 bg-brand-soft p-4 rounded-2xl hover:bg-brand-secondary/20 transition-colors">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-brand-primary font-bold">MTN</div>
                        <div className="text-left">
                           <p className="font-bold">Mobile Money</p>
                           <p className="text-[10px] opacity-50 uppercase font-bold">Directement par téléphone</p>
                        </div>
                     </button>
                     <button onClick={() => handleSimulatePayment(payingOrder.id)} className="w-full flex items-center gap-4 bg-brand-soft p-4 rounded-2xl hover:bg-brand-secondary/20 transition-colors">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-orange-500 font-bold">OR</div>
                        <div className="text-left">
                           <p className="font-bold">Orange Money</p>
                           <p className="text-[10px] opacity-50 uppercase font-bold">Simple et sécurisé</p>
                        </div>
                     </button>
                  </div>

                  <p className="text-[10px] text-center opacity-40 uppercase tracking-widest px-8">En cliquant, vous confirmez que vous avez scanné le code ou autorisé le retrait.</p>
               </motion.div>
            </div>
         )}
      </AnimatePresence>
    </div>
  );
};

const StoresView = ({ onStoreSelect, onBack }: { onStoreSelect: (storeId: string) => void, onBack: () => void }) => {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStores = async () => {
      const q = query(collection(db, 'stores'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setStores(snap.docs.map(d => ({ id: d.id, ...d.data() } as Store)));
      setLoading(false);
    };
    fetchStores();
  }, []);

  return (
    <div className="px-6 pt-10 pb-32">
       <div className="flex items-center gap-4 mb-8">
          <button onClick={onBack} className="p-2 bg-white rounded-full soft-shadow"><ArrowLeft size={20} /></button>
          <h1 className="text-3xl font-display">Boutiques</h1>
       </div>

       {loading ? (
          <div className="py-20 text-center">Chargement...</div>
       ) : (
          <div className="grid gap-6">
             {stores.map((store) => (
                <button 
                  key={store.id} 
                  onClick={() => onStoreSelect(store.id)}
                  className="bg-white p-6 rounded-3xl soft-shadow flex items-center gap-4 text-left w-full hover:scale-[1.02] transition-transform"
                >
                   <div className="w-16 h-16 rounded-2xl overflow-hidden bg-brand-soft">
                      <img 
                        src={store.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${store.name}`} 
                        alt={store.name} 
                        referrerPolicy="no-referrer"
                      />
                   </div>
                   <div className="flex-1">
                      <h4 className="font-bold text-lg">{store.name}</h4>
                      <p className="text-[10px] opacity-40 uppercase font-bold tracking-widest">{store.phoneNumber}</p>
                   </div>
                   <ChevronRight size={20} className="text-brand-primary" />
                </button>
             ))}
          </div>
       )}
    </div>
  );
};

const SellerPublicStoreView = ({ storeId, onBack, onProductSelect }: { storeId: string, onBack: () => void, onProductSelect: (p: Product) => void }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const storeSnap = await getDocs(query(collection(db, 'stores'), where('__name__', '==', storeId))); // doc lookup
      // Simplified: just get the store doc
      const storeDoc = await getDocs(query(collection(db, 'stores'), where('id', '==', storeId))); // Wait, I use ID
      // Safer:
      const qS = doc(db, 'stores', storeId);
      // But let's use what's likely in the DB (mapping ID)
      setStore(null); // Reset

      const snapS = await getDocs(query(collection(db, 'stores'))); 
      const found = snapS.docs.find(d => d.id === storeId);
      if (found) setStore({ id: found.id, ...found.data() } as Store);

      const q = query(collection(db, 'products'), where('storeId', '==', storeId));
      const snap = await getDocs(q);
      setProducts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
      setLoading(false);
    };
    fetchData();
  }, [storeId]);

  return (
    <div className="px-6 pt-10 pb-32">
       <div className="flex items-center gap-4 mb-4">
          <button onClick={onBack} className="p-2 bg-white rounded-full soft-shadow"><ArrowLeft size={20} /></button>
       </div>

       {loading ? (
          <div className="py-20 text-center">Chargement...</div>
       ) : (
          <>
            <header className="mb-10 text-center">
               <div className="w-24 h-24 rounded-3xl overflow-hidden mx-auto mb-4 soft-shadow">
                  <img 
                    src={store?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${store?.name}`} 
                    alt="" 
                    referrerPolicy="no-referrer"
                  />
               </div>
               <h1 className="text-3xl mb-1 font-display">{store?.name}</h1>
               <div className="flex items-center justify-center gap-2 text-brand-dark/40 text-xs mt-2">
                  <Phone size={12} /> {store?.phoneNumber}
               </div>
            </header>

            <div className="grid grid-cols-2 gap-4">
               {products.map(p => (
                  <ProductCard key={p.id} product={p} onClick={() => onProductSelect(p)} />
               ))}
            </div>
            {products.length === 0 && (
               <p className="text-center opacity-30 italic py-20">Aucun produit en vente.</p>
            )}
          </>
       )}
    </div>
  );
};

const RegisterSellerView = ({ onComplete, onBack, existingStoreCount }: { onComplete: () => void, onBack: () => void, existingStoreCount: number }) => {
  const { user, profile } = useAuth();
  const [formData, setFormData] = useState({
    storeName: '',
    phoneNumber: '',
    email: user?.email || '',
    photoURL: '',
    idCardUrl: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.storeName || !formData.phoneNumber || !formData.idCardUrl) {
      toast.error("Veuillez remplir les informations obligatoires (Nom, Téléphone, CNI)");
      return;
    }

    setLoading(true);
    try {
      // Create store document
      await addDoc(collection(db, 'stores'), {
        sellerId: user!.uid,
        name: formData.storeName,
        phoneNumber: formData.phoneNumber,
        email: formData.email,
        photoURL: formData.photoURL,
        idCardUrl: formData.idCardUrl,
        createdAt: serverTimestamp()
      });

      // Update user role if first store
      if (profile?.role !== 'seller') {
         await updateDoc(doc(db, 'users', user!.uid), {
            role: 'seller'
         });
      }

      toast.success(existingStoreCount > 0 ? "Deuxième boutique ouverte !" : "Boutique créée avec succès !");
      onComplete();
    } catch (e) {
      toast.error("Erreur lors de la création.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-6 pt-10 pb-32">
       <div className="flex items-center gap-4 mb-8">
          <button onClick={onBack} className="p-2 bg-white rounded-full soft-shadow"><ArrowLeft size={20} /></button>
          <h1 className="text-3xl font-display">Ma Nouvelle Boutique</h1>
       </div>
       
       <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white p-6 rounded-[32px] soft-shadow space-y-6">
             <div>
                <label className="text-[10px] uppercase font-bold tracking-widest text-brand-primary mb-2 block">Nom de la boutique</label>
                <div className="relative">
                   <StoreIcon className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30" size={18} />
                   <input 
                      type="text" 
                      value={formData.storeName}
                      onChange={e => setFormData({...formData, storeName: e.target.value})}
                      placeholder="Ex: Épices et Saveurs du Pays" 
                      className="w-full bg-brand-soft p-4 pl-12 rounded-2xl outline-none focus:ring-2 focus:ring-brand-primary/20 border-none"
                      required
                   />
                </div>
             </div>
             
             <div>
                <label className="text-[10px] uppercase font-bold tracking-widest text-brand-primary mb-2 block">Numéro de téléphone</label>
                <div className="relative">
                   <Phone className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30" size={18} />
                   <input 
                      type="tel" 
                      value={formData.phoneNumber}
                      onChange={e => setFormData({...formData, phoneNumber: e.target.value})}
                      placeholder="+225 07 00 00 00 00" 
                      className="w-full bg-brand-soft p-4 pl-12 rounded-2xl outline-none focus:ring-2 focus:ring-brand-primary/20 border-none"
                      required
                   />
                </div>
             </div>

             <div>
                <label className="text-[10px] uppercase font-bold tracking-widest text-brand-primary mb-2 block">Email de contact (facultatif)</label>
                <div className="relative">
                   <Mail className="absolute left-4 top-1/2 -translate-y-1/2 opacity-30" size={18} />
                   <input 
                      type="email" 
                      value={formData.email}
                      onChange={e => setFormData({...formData, email: e.target.value})}
                      placeholder="votre@email.com" 
                      className="w-full bg-brand-soft p-4 pl-12 rounded-2xl outline-none focus:ring-2 focus:ring-brand-primary/20 border-none"
                   />
                </div>
             </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-brand-primary block ml-2">Photo Boutique</label>
                <div 
                   onClick={() => setFormData({...formData, photoURL: `https://picsum.photos/seed/${Math.random()}/400`})}
                   className="h-40 bg-white rounded-3xl soft-shadow flex flex-col items-center justify-center border-2 border-dashed border-brand-soft hover:border-brand-primary/20 transition-colors cursor-pointer relative overflow-hidden"
                >
                   {formData.photoURL ? (
                      <img src={formData.photoURL} className="w-full h-full object-cover" alt="" />
                   ) : (
                      <>
                        <Camera size={24} className="opacity-20 mb-2" />
                        <span className="text-[10px] uppercase font-bold opacity-30">Cliquer</span>
                      </>
                   )}
                </div>
             </div>

             <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-brand-primary block ml-2">Photo de la CNI</label>
                <div 
                   onClick={() => setFormData({...formData, idCardUrl: `https://picsum.photos/seed/id-${Math.random()}/600/400`})}
                   className="h-40 bg-white rounded-3xl soft-shadow flex flex-col items-center justify-center border-2 border-dashed border-brand-soft hover:border-brand-primary/20 transition-colors cursor-pointer relative overflow-hidden"
                >
                   {formData.idCardUrl ? (
                      <div className="relative w-full h-full">
                         <img src={formData.idCardUrl} className="w-full h-full object-cover grayscale" alt="" />
                         <div className="absolute inset-0 bg-brand-primary/40 flex flex-col items-center justify-center gap-2">
                            <Check size={32} className="text-white" />
                            <span className="text-[10px] text-white font-bold uppercase tracking-widest">Enregistré</span>
                         </div>
                      </div>
                   ) : (
                      <>
                        <ImageIcon size={24} className="opacity-20 mb-2" />
                        <span className="text-[10px] uppercase font-bold opacity-30 text-center px-4">Scanner / Photo</span>
                      </>
                   )}
                </div>
             </div>
          </div>

          <button 
             type="submit" 
             disabled={loading}
             className="w-full bg-brand-primary text-white py-5 rounded-2xl font-bold soft-shadow shadow-brand-primary/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
          >
             {loading ? "Création en cours..." : "Ouvrir ma boutique maintenant"}
          </button>
       </form>
    </div>
  );
}

const ProfileView = ({ onViewChange, onStoreManage }: { onViewChange: (v: string) => void, onStoreManage: (storeId: string) => void }) => {
  const { user, profile, signIn, logout } = useAuth();
  const [isRegisteringSeller, setIsRegisteringSeller] = useState(false);
  const [userStores, setUserStores] = useState<Store[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);

  useEffect(() => {
     if (user && profile?.role === 'seller') {
        const fetchUserStores = async () => {
           setLoadingStores(true);
           const q = query(collection(db, 'stores'), where('sellerId', '==', user.uid));
           const snap = await getDocs(q);
           setUserStores(snap.docs.map(d => ({ id: d.id, ...d.data() } as Store)));
           setLoadingStores(false);
        };
        fetchUserStores();
     }
  }, [user, profile]);

  if (!user) return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-10 text-center">
      <div className="w-20 h-20 bg-brand-secondary rounded-full flex items-center justify-center mb-6">
         <UserIcon size={40} className="text-brand-primary" />
      </div>
      <h1 className="text-3xl mb-2">Rejoignez-nous</h1>
      <p className="text-brand-dark/60 mb-8 max-w-xs">Créez un compte pour acheter ou vendre vos produits locaux en toute sécurité.</p>
      <button 
        onClick={signIn}
        className="w-full bg-brand-primary text-white py-4 rounded-2xl font-semibold soft-shadow flex items-center justify-center gap-2"
      >
        <img src="https://www.google.com/favicon.ico" className="w-5" alt="google" />
        Continuer avec Google
      </button>
    </div>
  );

  if (user && isRegisteringSeller) {
    return <RegisterSellerView onComplete={() => window.location.reload()} onBack={() => setIsRegisteringSeller(false)} existingStoreCount={userStores.length} />;
  }

  if (user && !profile) {
    const handleSelectRole = async (role: 'buyer' | 'seller') => {
      if (role === 'seller') {
        setIsRegisteringSeller(true);
        return;
      }

      try {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          role,
          photoURL: user.photoURL,
          createdAt: serverTimestamp()
        });
        toast.success(`Bienvenue ! Votre compte acheteur est prêt.`);
        window.location.reload(); 
      } catch (e) {
        toast.error("Erreur lors de la création du profil.");
      }
    };

    return (
      <div className="px-6 pt-20 pb-32 flex flex-col items-center">
        <h1 className="text-3xl mb-4 text-center text-brand-dark">Bienvenue !</h1>
        <p className="text-center opacity-60 mb-10 max-w-xs">Choisissez comment vous souhaitez utiliser EasyConnect :</p>
        <div className="grid gap-4 w-full">
          <button onClick={() => handleSelectRole('buyer')} className="bg-white p-6 rounded-3xl soft-shadow flex items-center gap-4 group transition-all">
            <div className="w-12 h-12 bg-brand-soft rounded-full flex items-center justify-center group-hover:bg-brand-secondary transition-colors">
              <ShoppingBag className="text-brand-primary" size={24} />
            </div>
            <div className="text-left">
              <p className="font-bold text-brand-dark">Je suis un Acheteur</p>
              <p className="text-xs opacity-50">Pour découvrir et commander des produits locaux.</p>
            </div>
          </button>
          <button onClick={() => handleSelectRole('seller')} className="bg-white p-6 rounded-3xl soft-shadow flex items-center gap-4 group transition-all">
            <div className="w-12 h-12 bg-brand-soft rounded-full flex items-center justify-center group-hover:bg-brand-accent/20 transition-colors">
              <StoreIcon className="text-brand-primary" size={24} />
            </div>
            <div className="text-left">
              <p className="font-bold text-brand-dark">Je suis un Vendeur</p>
              <p className="text-xs opacity-50">Pour proposer mes produits au marché.</p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (user && profile?.role === 'seller') {
    return (
      <div className="px-6 pt-10 pb-32">
         <header className="flex flex-col items-center mb-10 text-center">
            <div className="relative mb-4">
               <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white soft-shadow">
                  <img src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user.displayName}`} alt="avatar" className="w-full h-full object-cover" />
               </div>
            </div>
            <h2 className="text-3xl font-display mb-1">{user.displayName}</h2>
            <div className="flex items-center gap-2">
               <span className="px-4 py-1 bg-brand-secondary text-brand-primary rounded-full text-[10px] font-bold uppercase tracking-widest">
                  Vendeur ({userStores.length})
               </span>
            </div>
         </header>

         <div className="space-y-4 mb-8">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-brand-primary ml-2 mb-2">Mes Boutiques ({userStores.length}/2)</h3>
            
            {loadingStores ? (
               <div className="py-10 text-center opacity-40">Chargement de vos boutiques...</div>
            ) : (
               <>
                  <div className="grid gap-3">
                     {userStores.map(store => (
                        <button 
                           key={store.id}
                           onClick={() => onStoreManage(store.id)}
                           className="bg-white p-5 rounded-[32px] soft-shadow flex items-center gap-4 group hover:ring-2 hover:ring-brand-primary transition-all"
                        >
                           <div className="w-12 h-12 bg-brand-soft rounded-2xl overflow-hidden flex-shrink-0">
                              <img 
                                src={store.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${store.name}`} 
                                className="w-full h-full object-cover" 
                                alt="" 
                                referrerPolicy="no-referrer"
                              />
                           </div>
                           <div className="flex-1 text-left">
                              <h4 className="font-bold text-brand-dark">{store.name}</h4>
                              <p className="text-[10px] opacity-40 uppercase font-bold tracking-widest">Gérer le stock & commandes</p>
                           </div>
                           <ChevronRight size={18} className="text-brand-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                     ))}
                  </div>

                  {userStores.length < 2 ? (
                     <button 
                        onClick={() => setIsRegisteringSeller(true)}
                        className="w-full bg-brand-soft border-2 border-dashed border-brand-primary/20 p-6 rounded-3xl flex flex-col items-center justify-center gap-2 hover:bg-brand-secondary/10 transition-colors"
                     >
                        <PlusCircle className="text-brand-primary" size={24} />
                        <span className="text-[10px] uppercase font-bold tracking-widest text-brand-primary">Ouvrir ma 2ème boutique</span>
                     </button>
                  ) : (
                     <div className="bg-brand-soft p-4 rounded-2xl flex items-center gap-3 grayscale opacity-60">
                        <Check size={18} className="text-brand-primary" />
                        <p className="text-[10px] uppercase font-bold tracking-widest">Limite de 2 boutiques atteinte</p>
                     </div>
                  )}
               </>
            )}
         </div>

         <div className="bg-white rounded-[32px] soft-shadow overflow-hidden mb-8">
            <button className="w-full px-6 py-5 flex items-center gap-4 hover:bg-brand-soft/50 transition-colors" onClick={() => toast("Paramètres bientôt disponibles")}>
               <UserIcon size={20} className="text-brand-primary opacity-60" />
               <span className="flex-1 text-left font-bold text-sm">Réglages du compte</span>
               <ChevronRight size={18} className="opacity-30" />
            </button>
         </div>

         <button onClick={logout} className="w-full text-red-500 font-bold py-4 flex items-center justify-center gap-2 hover:bg-red-50 rounded-2xl transition-colors">
            <LogOut size={20} /> Déconnexion
         </button>
      </div>
    );
  }

  return (
    <div className="px-6 pt-10 pb-32">
       <header className="flex flex-col items-center mb-10">
          <div className="w-24 h-24 rounded-full overflow-hidden mb-4 border-4 border-white soft-shadow">
             <img src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user.displayName}`} alt="avatar" />
          </div>
          <h2 className="text-2xl mb-1">{user.displayName}</h2>
          <span className="px-4 py-1 bg-brand-secondary rounded-full text-xs font-bold text-brand-primary uppercase tracking-widest">
            {profile?.role || 'Acheteur'}
          </span>
       </header>

       <div className="bg-white rounded-3xl soft-shadow overflow-hidden mb-8">
          <button 
            onClick={() => onViewChange('seller-store')}
            className="w-full px-6 py-4 flex items-center gap-4 hover:bg-brand-soft/50 transition-colors"
          >
             <StoreIcon size={20} className="text-brand-primary" />
             <span className="flex-1 text-left font-medium">Boutique & Produits</span>
             <ChevronRight size={18} className="opacity-30" />
          </button>
          <hr className="border-brand-soft mx-6" />
          <button className="w-full px-6 py-4 flex items-center gap-4 hover:bg-brand-soft/50 transition-colors" onClick={() => toast("Paramètres indisponibles")}>
             <UserIcon size={20} className="text-brand-primary" />
             <span className="flex-1 text-left font-medium">Paramètres de sécurité</span>
             <ChevronRight size={18} className="opacity-30" />
          </button>
       </div>

       <button 
         onClick={logout}
         className="w-full flex items-center justify-center gap-2 text-red-500 font-semibold py-4"
       >
          <LogOut size={20} /> Déconnexion
       </button>
    </div>
  );
};

const AddProductView = ({ onBack, storeId }: { onBack: () => void, storeId: string }) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({ name: '', price: '', category: 'Alimentation', description: '', stock: '10' });
  const [loading, setLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showImageBank, setShowImageBank] = useState(false);

  const imageBank = [
    { url: "https://images.unsplash.com/photo-1518977676601-b53f02bad67b?auto=format&fit=crop&q=80&w=400", label: "Pommes de terre" },
    { url: "https://images.unsplash.com/photo-1582284540020-8acaf01f344a?auto=format&fit=crop&q=80&w=400", label: "Tomates Rouges" },
    { url: "https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?auto=format&fit=crop&q=80&w=400", label: "Condiments Verts" },
    { url: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&q=80&w=400", label: "Épices" }
  ];

  const handleCapture = () => {
    toast("L'accès à la caméra sera disponible après configuration des permissions.", {
      icon: '📸',
    });
    // Fallback selection for demo
    setSelectedImage("https://images.unsplash.com/photo-1566385101042-1a000c1267c4?auto=format&fit=crop&q=80&w=400");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!selectedImage) {
      toast.error("Veuillez choisir ou prendre une photo de la marchandise.");
      return;
    }
    setLoading(true);

    try {
      await addDoc(collection(db, 'products'), {
        ...formData,
        price: parseFloat(formData.price),
        stock: parseInt(formData.stock),
        sellerId: user.uid,
        storeId: storeId,
        imageUrls: [selectedImage],
        createdAt: serverTimestamp()
      });
      toast.success("Produit publié avec succès !");
      onBack();
    } catch (e) {
      toast.error("Erreur lors de la publication.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-6 pt-10 pb-32">
       <div className="flex items-center gap-4 mb-8">
          <button onClick={onBack} className="p-2 bg-white rounded-full soft-shadow"><ArrowLeft size={20} /></button>
          <h1 className="text-3xl">Publier</h1>
       </div>

       <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex flex-col items-center gap-4 py-6 bg-white rounded-[40px] soft-shadow border-2 border-dashed border-brand-dark/10">
             {selectedImage ? (
                <div className="relative w-40 h-40 rounded-3xl overflow-hidden soft-shadow">
                   <img src={selectedImage} alt="Preview" className="w-full h-full object-cover" />
                   <button 
                     type="button"
                     onClick={() => setSelectedImage(null)}
                     className="absolute top-2 right-2 bg-white/80 p-1 rounded-full text-brand-accent"
                   >
                     <Plus className="rotate-45" size={16} />
                   </button>
                </div>
             ) : (
                <div className="flex flex-col items-center gap-6 w-full px-6">
                   <div className="flex gap-4 w-full">
                      <button 
                         type="button"
                         onClick={handleCapture}
                         className="flex-1 flex flex-col items-center gap-2 bg-brand-soft p-4 rounded-3xl text-brand-primary"
                      >
                         <Camera size={32} />
                         <span className="text-[10px] font-bold uppercase tracking-widest text-center">Filmer la marchandise</span>
                      </button>
                      <button 
                         type="button"
                         onClick={() => setShowImageBank(!showImageBank)}
                         className="flex-1 flex flex-col items-center gap-2 bg-brand-secondary/30 p-4 rounded-3xl text-brand-primary"
                      >
                         <ImageIcon size={32} />
                         <span className="text-[10px] font-bold uppercase tracking-widest text-center">Banque d'images</span>
                      </button>
                   </div>

                   <AnimatePresence>
                      {showImageBank && (
                         <motion.div 
                           initial={{ height: 0, opacity: 0 }}
                           animate={{ height: 'auto', opacity: 1 }}
                           exit={{ height: 0, opacity: 0 }}
                           className="grid grid-cols-2 gap-3 w-full overflow-hidden"
                         >
                            {imageBank.map((img, i) => (
                               <button 
                                 key={i} 
                                 type="button"
                                 onClick={() => { setSelectedImage(img.url); setShowImageBank(false); }}
                                 className="relative aspect-square rounded-2xl overflow-hidden group"
                               >
                                  <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                     <span className="text-white text-[10px] font-bold uppercase">{img.label}</span>
                                  </div>
                               </button>
                            ))}
                         </motion.div>
                      )}
                   </AnimatePresence>
                </div>
             )}
          </div>

          <div>
             <label className="text-xs font-bold uppercase tracking-widest opacity-40 ml-2">Nom du produit</label>
             <input 
                required
                type="text" 
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
                className="w-full bg-white rounded-2xl px-6 py-4 mt-2 soft-shadow border-none focus:ring-2 focus:ring-brand-primary outline-none" 
             />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
               <label className="text-xs font-bold uppercase tracking-widest opacity-40 ml-2">Prix (FCFA)</label>
               <input 
                  required
                  type="number" 
                  value={formData.price}
                  onChange={e => setFormData({...formData, price: e.target.value})}
                  className="w-full bg-white rounded-2xl px-6 py-4 mt-2 soft-shadow border-none focus:ring-2 focus:ring-brand-primary outline-none" 
               />
            </div>
            <div>
               <label className="text-xs font-bold uppercase tracking-widest opacity-40 ml-2">Stock</label>
               <input 
                  required
                  type="number" 
                  value={formData.stock}
                  onChange={e => setFormData({...formData, stock: e.target.value})}
                  className="w-full bg-white rounded-2xl px-6 py-4 mt-2 soft-shadow border-none focus:ring-2 focus:ring-brand-primary outline-none" 
               />
            </div>
          </div>
          <div>
             <label className="text-xs font-bold uppercase tracking-widest opacity-40 ml-2">Catégorie</label>
             <select 
                value={formData.category}
                onChange={e => setFormData({...formData, category: e.target.value})}
                className="w-full bg-white rounded-2xl px-6 py-4 mt-2 soft-shadow border-none focus:ring-2 focus:ring-brand-primary outline-none appearance-none"
             >
                <option>Alimentation</option>
                <option>Beauté</option>
                <option>Maison</option>
                <option>Autre</option>
             </select>
          </div>
          <div>
             <label className="text-xs font-bold uppercase tracking-widest opacity-40 ml-2">Description</label>
             <textarea 
                rows={4}
                value={formData.description}
                onChange={e => setFormData({...formData, description: e.target.value})}
                className="w-full bg-white rounded-2xl px-6 py-4 mt-2 soft-shadow border-none focus:ring-2 focus:ring-brand-primary outline-none" 
             />
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-brand-primary text-white py-4 rounded-3xl font-bold soft-shadow hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? "Chargement..." : "Publier le produit"}
          </button>
       </form>
    </div>
  );
};

const SellerStoreView = ({ storeId, onBack, onAddClick }: { storeId: string, onBack: () => void, onAddClick: () => void }) => {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'stock' | 'orders'>('stock');

  useEffect(() => {
    if (!user || !storeId) return;
    const fetchData = async () => {
      try {
        // Store
        const storeRef = doc(db, 'stores', storeId);
        const storeSnap = await getDoc(storeRef);
        if (storeSnap.exists()) {
          setStore({ id: storeSnap.id, ...storeSnap.data() } as Store);
        }

        // Products
        const qP = query(collection(db, 'products'), where('storeId', '==', storeId));
        const snapP = await getDocs(qP);
        setProducts(snapP.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
        
        // Orders - Must include sellerId filter to comply with rules if not an admin
        const qO = query(
          collection(db, 'orders'), 
          where('storeId', '==', storeId),
          where('sellerId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        const snapO = await getDocs(qO);
        setOrders(snapO.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
      } catch (err) {
        console.error("Error fetching store data:", err);
        toast.error("Erreur d'accès aux données de la boutique.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, storeId]);

  return (
    <div className="px-6 pt-10 pb-32">
       <div className="flex items-center justify-between mb-2">
          <button onClick={onBack} className="p-2 bg-white rounded-full soft-shadow text-brand-dark/40 hover:text-brand-primary transition-colors"><ArrowLeft size={20} /></button>
          <button onClick={onAddClick} className="bg-brand-primary text-white px-4 py-2 rounded-2xl soft-shadow font-bold text-xs flex items-center gap-2">
            <Plus size={18} /> Ajouter
          </button>
       </div>

       <header className="mb-10 text-center">
          <h1 className="text-4xl font-display">{store?.name || "Ma Boutique"}</h1>
          <p className="text-brand-dark/40 italic mt-1 font-medium">{store?.phoneNumber}</p>
       </header>

       <div className="flex gap-2 p-1 bg-white rounded-2xl soft-shadow mb-8">
          <button 
            onClick={() => setTab('stock')}
            className={cn("flex-1 py-3 rounded-xl font-bold text-sm transition-all", tab === 'stock' ? "bg-brand-primary text-white" : "opacity-40")}
          >
            Inventaire
          </button>
          <button 
            onClick={() => setTab('orders')}
            className={cn("flex-1 py-3 rounded-xl font-bold text-sm transition-all", tab === 'orders' ? "bg-brand-primary text-white" : "opacity-40")}
          >
            Commandes ({orders.length})
          </button>
       </div>

       {loading ? (
          <div className="py-20 text-center">Chargement...</div>
       ) : (
          <div className="space-y-4">
             {tab === 'stock' ? (
                products.length === 0 ? (
                   <div className="py-20 text-center opacity-40 italic">Aucune marchandise en rayon.</div>
                ) : (
                   products.map(p => (
                      <div key={p.id} className="bg-white p-4 rounded-3xl soft-shadow flex gap-4 items-center">
                         <img src={p.imageUrls[0]} className="w-16 h-16 rounded-2xl object-cover" alt="" referrerPolicy="no-referrer" />
                         <div className="flex-1">
                            <h4 className="font-bold">{p.name}</h4>
                            <div className="flex items-center gap-2 mt-1">
                               <span className="text-[10px] bg-brand-soft px-2 py-0.5 rounded-full font-bold text-brand-primary">{p.price} FCFA/u</span>
                               <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold text-white", p.stock > 10 ? "bg-green-500" : "bg-brand-accent")}>
                                  Qte: {p.stock}
                               </span>
                            </div>
                         </div>
                         <button onClick={() => toast("Edition")} className="p-2 opacity-20 hover:opacity-100"><ChevronRight size={20} /></button>
                      </div>
                   ))
                )
             ) : (
                orders.length === 0 ? (
                   <div className="py-20 text-center opacity-40 italic">Aucune commande reçue.</div>
                ) : (
                   orders.map(order => (
                      <div key={order.id} className="bg-white p-6 rounded-3xl soft-shadow">
                         <div className="flex justify-between items-start mb-3">
                            <div>
                               <p className="text-[10px] font-bold text-brand-primary uppercase">Cde #{order.id.slice(0,6)}</p>
                               <p className="font-bold mt-1">{order.totalPrice} FCFA</p>
                            </div>
                            <span className="px-3 py-1 bg-brand-secondary text-brand-primary rounded-full text-[10px] font-bold uppercase">
                               {order.status}
                            </span>
                         </div>
                         <div className="flex justify-end gap-2 mt-4">
                            <button className="px-4 py-2 bg-brand-soft rounded-xl text-[10px] font-bold uppercase">Détails</button>
                            <button className="px-4 py-2 bg-brand-primary text-white rounded-xl text-[10px] font-bold uppercase">Valider</button>
                         </div>
                      </div>
                   ))
                )
             )}
          </div>
       )}
    </div>
  );
};

const CartView = ({ 
  carts, 
  onUpdateQuantity, 
  onRemove, 
  onCheckout, 
  onBack 
}: { 
  carts: { [storeId: string]: Cart },
  onUpdateQuantity: (storeId: string, productId: string, delta: number) => void,
  onRemove: (storeId: string, productId: string) => void,
  onCheckout: (storeId: string) => void,
  onBack: () => void 
}) => {
  const entries = Object.entries(carts).filter(([_, cart]) => cart.items.length > 0);

  return (
    <div className="px-6 pt-10 pb-32">
       <div className="flex items-center gap-4 mb-8">
          <button onClick={onBack} className="p-2 bg-white rounded-full soft-shadow"><ArrowLeft size={20} /></button>
          <h1 className="text-3xl text-brand-dark font-display">Mon Panier</h1>
       </div>

       {entries.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center">
             <div className="w-20 h-20 bg-brand-soft rounded-full flex items-center justify-center mb-6 opacity-40">
                <ShoppingCart size={40} />
             </div>
             <p className="opacity-40 italic">Votre panier est vide.</p>
             <button onClick={onBack} className="mt-6 text-brand-primary font-bold underline">Retour au marché</button>
          </div>
       ) : (
          <div className="space-y-10">
             {entries.map(([storeId, cart]) => (
                <section key={storeId} className="bg-white rounded-[40px] soft-shadow p-6">
                   <div className="flex items-center gap-2 mb-6">
                      <StoreIcon size={18} className="text-brand-primary" />
                      <h3 className="font-bold text-lg uppercase tracking-wider text-brand-dark/40 text-[10px]">Boutique #{storeId.slice(0,6)}</h3>
                   </div>

                   <div className="space-y-6 mb-8">
                      {cart.items.map(item => (
                         <div key={item.productId} className="flex gap-4">
                            <img src={item.product.imageUrls[0]} className="w-20 h-20 rounded-2xl object-cover" alt="" />
                            <div className="flex-1">
                               <h4 className="font-bold">{item.product.name}</h4>
                               <p className="text-xs opacity-50 mb-3">{item.product.price} FCFA</p>
                               <div className="flex items-center gap-4">
                                  <div className="flex items-center gap-3 bg-brand-soft px-3 py-1 rounded-full">
                                     <button onClick={() => onUpdateQuantity(storeId, item.productId, -1)} className="text-brand-primary"><MinusCircle size={18} /></button>
                                     <span className="font-bold text-sm min-w-[20px] text-center">{item.quantity}</span>
                                     <button onClick={() => onUpdateQuantity(storeId, item.productId, 1)} className="text-brand-primary"><PlusCircle size={18} /></button>
                                  </div>
                                  <button onClick={() => onRemove(storeId, item.productId)} className="text-red-400 p-2"><Trash2 size={18} /></button>
                               </div>
                            </div>
                         </div>
                      ))}
                   </div>

                   <div className="border-t border-brand-soft pt-6 flex justify-between items-center mb-6">
                      <span className="text-brand-dark/40 font-bold uppercase text-[10px] tracking-widest">Total Boutique</span>
                      <span className="text-xl font-display font-bold">
                         {cart.items.reduce((sum, i) => sum + (i.product.price * i.quantity), 0)} FCFA
                      </span>
                   </div>

                   <button 
                     onClick={() => onCheckout(storeId)}
                     className="w-full bg-brand-primary text-white py-4 rounded-2xl font-bold soft-shadow shadow-brand-primary/20"
                   >
                      Valider et Commander
                   </button>
                </section>
             ))}
          </div>
       )}
    </div>
  );
}

// --- Main App Entry ---

function AppContent() {
  const { user } = useAuth();
  const [currentView, setCurrentView] = useState('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [managingStoreId, setManagingStoreId] = useState<string | null>(null);
  const [carts, setCarts] = useState<{ [storeId: string]: Cart }>({});

  const addToCart = (product: Product) => {
    setCarts(prev => {
      const storeCarts = { ...prev };
      const cart = storeCarts[product.storeId] || { storeId: product.storeId, items: [] };
      
      const existingItem = cart.items.find(i => i.productId === product.id);
      if (existingItem) {
        existingItem.quantity += 1;
      } else {
        cart.items.push({ productId: product.id, quantity: 1, product });
      }

      storeCarts[product.storeId] = { ...cart };
      toast.success(`Ajouté au panier !`);
      return storeCarts;
    });
  };

  const updateCartQuantity = (storeId: string, productId: string, delta: number) => {
    setCarts(prev => {
      const storeCarts = { ...prev };
      const cart = storeCarts[storeId];
      if (!cart) return prev;

      const item = cart.items.find(i => i.productId === productId);
      if (item) {
        item.quantity = Math.max(1, item.quantity + delta);
      }

      return { ...storeCarts, [storeId]: { ...cart, items: [...cart.items] } };
    });
  };

  const removeFromCart = (storeId: string, productId: string) => {
    setCarts(prev => {
      const storeCarts = { ...prev };
      const cart = storeCarts[storeId];
      if (!cart) return prev;

      cart.items = cart.items.filter(i => i.productId !== productId);
      if (cart.items.length === 0) {
        delete storeCarts[storeId];
      } else {
        storeCarts[storeId] = { ...cart };
      }
      return { ...storeCarts };
    });
  };

  const clearCart = (storeId: string) => {
    setCarts(prev => {
      const next = { ...prev };
      delete next[storeId];
      return next;
    });
  };

  const handleCheckout = async (storeId: string) => {
    if (!user) {
      toast("Veuillez vous connecter pour commander");
      setCurrentView('profile');
      return;
    }

    const cart = carts[storeId];
    if (!cart) return;

    try {
      const totalPrice = cart.items.reduce((sum, i) => sum + (i.product.price * i.quantity), 0);
      await addDoc(collection(db, 'orders'), {
        buyerId: user.uid,
        sellerId: cart.items[0].product.sellerId,
        storeId: storeId,
        productIds: cart.items.map(i => i.productId),
        status: 'pending',
        totalPrice,
        createdAt: serverTimestamp(),
      });
      
      clearCart(storeId);
      toast.success("Commande envoyée ! Procédez au paiement.");
      setCurrentView('orders');
    } catch (e) {
      toast.error("Erreur lors de la validation.");
    }
  };

  const cartCount = (Object.values(carts) as Cart[]).reduce((sum, c) => sum + c.items.length, 0);

  const handleProductSelect = (p: Product) => {
    setSelectedProduct(p);
    setCurrentView('product-detail');
  };

  return (
    <div className="max-w-md mx-auto min-h-screen bg-brand-soft relative overflow-x-hidden">
      <Toaster position="top-center" />
      
      <AnimatePresence mode="wait">
        {currentView === 'home' && (
          <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <HomeView onProductSelect={handleProductSelect} onViewChange={setCurrentView} />
          </motion.div>
        )}

        {currentView === 'cart' && (
           <motion.div key="cart" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <CartView 
                carts={carts} 
                onUpdateQuantity={updateCartQuantity}
                onRemove={removeFromCart}
                onCheckout={handleCheckout}
                onBack={() => setCurrentView('home')}
              />
           </motion.div>
        )}

        {currentView === 'stores' && (
           <motion.div key="stores" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <StoresView 
                onStoreSelect={(id) => { setSelectedStoreId(id); setCurrentView('seller-public'); }}
                onBack={() => setCurrentView('home')} 
              />
           </motion.div>
        )}

        {currentView === 'seller-public' && selectedStoreId && (
           <motion.div key="seller-public" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <SellerPublicStoreView 
                storeId={selectedStoreId} 
                onProductSelect={handleProductSelect}
                onBack={() => setCurrentView('stores')} 
              />
           </motion.div>
        )}
        
        {currentView === 'product-detail' && selectedProduct && (
          <motion.div key="detail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ProductDetailView 
              product={selectedStoreId ? undefined : selectedProduct} // Placeholder logic fix
              {...(selectedProduct as any)}
              onBack={() => setCurrentView('home')} 
              onAddToCart={addToCart}
            />
          </motion.div>
        )}

        {currentView === 'profile' && (
           <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <ProfileView 
                onViewChange={setCurrentView} 
                onStoreManage={(id) => { setManagingStoreId(id); setCurrentView('seller-store'); }}
              />
           </motion.div>
        )}

        {currentView === 'add-product' && managingStoreId && (
           <motion.div key="add-product" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <AddProductView storeId={managingStoreId} onBack={() => setCurrentView('seller-store')} />
           </motion.div>
        )}

        {currentView === 'seller-store' && managingStoreId && (
           <motion.div key="seller-store" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <SellerStoreView 
                storeId={managingStoreId}
                onBack={() => setCurrentView('profile')} 
                onAddClick={() => setCurrentView('add-product')}
              />
           </motion.div>
        )}

        {currentView === 'orders' && (
           <motion.div key="orders" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <OrdersView />
           </motion.div>
        )}

        {currentView === 'chat' && (
           <div className="p-20 text-center opacity-40 italic">
              Cette fonctionnalité sera disponible prochainement.
              <button onClick={() => setCurrentView('home')} className="block mt-4 text-brand-primary not-italic font-bold underline">Retour</button>
           </div>
        )}
      </AnimatePresence>

      {currentView !== 'product-detail' && (
        <Navbar onViewChange={setCurrentView} cartCount={cartCount} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
