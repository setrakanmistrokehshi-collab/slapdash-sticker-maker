import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const DEFAULTS = { maintenanceMode: false, adsEnabled: true, watermarkEnabled: true, proPriceDisplay: 'N800/mo' };
const Ctx = createContext(DEFAULTS);
export const useSettings = () => useContext(Ctx);

export function SettingsProvider({ children }) {
  const [s, setS] = useState(DEFAULTS);
  useEffect(() => {
    api('/settings/public').then(setS).catch(() => {});
  }, []);
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>;
}
