import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const mem: Record<string, unknown> = {};
const subs = new Map<string, Set<(v: any) => void>>();

/** Small persisted setting, shared across screens. */
export function useSetting<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>((mem[key] as T) ?? initial);
  useEffect(() => {
    let set = subs.get(key);
    if (!set) subs.set(key, (set = new Set()));
    set.add(setValue);
    if (!(key in mem)) {
      AsyncStorage.getItem('htg.setting.' + key)
        .then((raw) => {
          if (raw != null) {
            mem[key] = JSON.parse(raw);
            subs.get(key)?.forEach((s) => s(mem[key]));
          }
        })
        .catch(() => {});
    }
    return () => {
      set!.delete(setValue);
    };
  }, [key]);
  const update = (v: T) => {
    mem[key] = v;
    subs.get(key)?.forEach((s) => s(v));
    AsyncStorage.setItem('htg.setting.' + key, JSON.stringify(v)).catch(() => {});
  };
  return [value, update];
}
