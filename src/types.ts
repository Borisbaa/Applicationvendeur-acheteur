/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'buyer' | 'seller';
  photoURL?: string;
  bio?: string;
  createdAt: any;
}

export interface Store {
  id: string;
  sellerId: string;
  name: string;
  phoneNumber: string;
  email?: string;
  photoURL?: string;
  idCardUrl: string;
  createdAt: any;
}

export interface Product {
  id: string;
  sellerId: string;
  storeId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrls: string[];
  stock: number;
  createdAt: any;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  storeId: string;
  productIds: string[];
  status: 'pending' | 'completed' | 'cancelled';
  totalPrice: number;
  qrCodeData?: string;
  createdAt: any;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  createdAt: any;
}

export interface Chat {
  id: string;
  participants: string[];
  lastMessage?: string;
  updatedAt: any;
}

export interface CartItem {
  productId: string;
  quantity: number;
  product: Product;
}

export interface Cart {
  storeId: string;
  items: CartItem[];
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
  path: string | null;
  authInfo: {
    userId: string;
    email: string;
    emailVerified: boolean;
    isAnonymous: boolean;
    providerInfo: { providerId: string; displayName: string; email: string; }[];
  }
}
