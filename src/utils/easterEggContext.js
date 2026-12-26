import { createContext, useContext } from 'react';

export const EasterEggContext = createContext(null);

export function useEasterEgg() {
  return useContext(EasterEggContext);
}
