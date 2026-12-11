import { siteWhatsappLink } from "@/config/site";

export function WhatsappFloat() {
  const wa = siteWhatsappLink();
  if (!wa) return null;
  return (
    <a href={wa} target="_blank" rel="noreferrer" aria-label="Escríbenos por WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg ring-4 ring-white hover:scale-105 print:hidden">
      <svg viewBox="0 0 32 32" aria-hidden className="h-7 w-7 fill-current">
        <path d="M16 3C9 3 3.4 8.6 3.4 15.5c0 2.2.6 4.4 1.7 6.3L3.3 28.7l7.1-1.8c1.8 1 3.8 1.5 5.6 1.5 7 0 12.6-5.6 12.6-12.6S23 3 16 3zm0 23c-1.8 0-3.6-.5-5.1-1.4l-.4-.2-4.2 1.1 1.1-4.1-.2-.4c-1-1.6-1.5-3.5-1.5-5.4C5.7 9.9 10.3 5.3 16 5.3S26.3 9.9 26.3 15.6 21.7 26 16 26zm5.7-7.7c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.4 8.4 0 0 1-4.2-3.7c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.5 1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5 1.9.8 2.6.9 3.6.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4l-.5-.3z"/>
      </svg>
    </a>
  );
}
