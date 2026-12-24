import { useState } from "react";

/** « Vérifier la configuration » of one service, shared by the two admins. `checkedValue`: the settings the answer is about. */
export function useConfigurationCheck<V, C>(value: V, ask: (value: V) => Promise<C>) {
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<C | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checkedValue, setCheckedValue] = useState<V | null>(null);
  const runCheck = async () => {
    setChecking(true);
    setCheck(null);
    setCheckError(null);
    setCheckedValue(value);
    try {
      setCheck(await ask(value));
    } catch (error) {
      setCheckError(error instanceof Error ? error.message : String(error));
    } finally {
      setChecking(false);
    }
  };
  return { checking, check, checkError, checkedValue, runCheck };
}
