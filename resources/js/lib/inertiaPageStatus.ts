import { router } from "@inertiajs/react";
import { useEffect, useState } from "react";

export function useInertiaPageStatus() {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const stopStart = router.on("start", () => {
      setLoading(true);
      setFailed(false);
    });
    const stopFinish = router.on("finish", () => {
      setLoading(false);
    });
    const stopInvalid = router.on("invalid", (event) => {
      event.preventDefault();
      setFailed(true);
      setLoading(false);
    });
    const stopException = router.on("exception", (event) => {
      event.preventDefault();
      setFailed(true);
      setLoading(false);
    });

    return () => {
      stopStart();
      stopFinish();
      stopInvalid();
      stopException();
    };
  }, []);

  return {
    loading,
    failed,
    retry: () => {
      setFailed(false);
      router.reload();
    },
  };
}
