// Tujuan zupple://auth-callback. Juga menyelesaikan login bila aplikasi sempat ditutup sistem.
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect } from "react";

import { describeError } from "@/lib/error-message";
import { completeSignIn } from "@/lib/google-auth";

export default function AuthCallback() {
  const url = Linking.useURL();

  useEffect(() => {
    // Layar pembuka masih ada di bawah: biarkan ia yang menyelesaikan login.
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (!url) return;
    completeSignIn(url)
      .then(() => router.replace("/"))
      .catch((failure) => router.replace({ pathname: "/", params: { login: "1", error: describeError(failure).message } }));
  }, [url]);

  return null;
}
