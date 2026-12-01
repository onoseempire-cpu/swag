import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { storeApi } from '../../shared/api';

const StoreDataContext = createContext(null);

export function StoreDataProvider({ children }) {
  const [data, setData] = useState({
    settings: {},
    categories: [],
    collections: [],
    comingSoon: [],
    products: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const res = await storeApi.getBootstrap();
      setData({
        settings: res.settings || {},
        categories: res.categories || [],
        collections: res.collections || [],
        comingSoon: res.comingSoon || [],
        products: res.products || [],
      });
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load store catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <StoreDataContext.Provider value={{ ...data, loading, error, refresh }}>
      {children}
    </StoreDataContext.Provider>
  );
}

export function useStoreData() {
  const ctx = useContext(StoreDataContext);
  if (!ctx) throw new Error('useStoreData must be used inside StoreDataProvider');
  return ctx;
}
