import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showSuccess = useCallback((message) => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const value = useMemo(() => ({ showSuccess }), [showSuccess]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast && (
        <div className="fixed inset-x-4 bottom-5 z-[100] flex justify-center pointer-events-none" role="status" aria-live="polite">
          <button type="button" className="pointer-events-auto card bg-green px-5 py-3 max-w-md text-left" onClick={dismiss} aria-label="Dismiss success message">
            <span className="block text-lg">Success</span>
            <span className="block text-sm text-gray-800">{toast.message}</span>
          </button>
        </div>
      )}
    </Ctx.Provider>
  );
}
