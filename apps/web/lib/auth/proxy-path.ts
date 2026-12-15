export function isApiOrTrpcPath(pathname: string) {
  return /^\/(api|trpc)(\/|$)/.test(pathname);
}
