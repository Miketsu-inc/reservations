import { useCanGoBack, useMatches, useRouter } from "@tanstack/react-router";

export function useCloseOverlay() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const closeTo = useMatches({
    select: (matches) => matches.at(-1)?.staticData.overlay?.closeTo,
  });

  return () => {
    if (canGoBack) router.history.back();
    else router.navigate({ to: closeTo, params: true, replace: true });
  };
}
