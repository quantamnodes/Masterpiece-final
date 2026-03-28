import { useState, useEffect, useCallback } from "react";

const LS_KEY = "axiom_contact_content";

export interface ContactContent {
  hero: {
    badge: string;
    headline: string;
    subheading: string;
  };
  cardLabels: {
    emailLabel: string;
    phoneLabel: string;
    addressLabel: string;
  };
  form: {
    title: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    missionLabel: string;
    missionPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    submitText: string;
    reasons: string[];
  };
  sla: {
    title: string;
    items: string[];
  };
  secure: {
    title: string;
    body: string;
  };
  catalogLinkText: string;
}

export const DEFAULT_CONTACT_CONTENT: ContactContent = {
  hero: {
    badge: "24/7 Protocol Support Active",
    headline: "CONTACT MISSION CONTROL",
    subheading:
      "Whether you're building a workstation, scaling an enterprise deployment, or need post-sale support — our engineers are standing by.",
  },
  cardLabels: {
    emailLabel: "TRANSMISSION",
    phoneLabel: "DIRECT LINE",
    addressLabel: "COORDINATES",
  },
  form: {
    title: "Open a Ticket",
    nameLabel: "Operator Name",
    namePlaceholder: "Your full name",
    emailLabel: "Secure Channel",
    emailPlaceholder: "your@email.com",
    missionLabel: "Mission Type",
    missionPlaceholder: "Select a category...",
    messageLabel: "Message Payload",
    messagePlaceholder: "Describe your requirements in detail...",
    submitText: "Transmit Message",
    reasons: [
      "Pre-sales / configuration advice",
      "Enterprise & bulk procurement",
      "Technical support",
      "Warranty & RMA",
      "Partnership enquiry",
      "Other",
    ],
  },
  sla: {
    title: "SLA Guarantees",
    items: [
      "4-hour initial response on all tickets",
      "Priority queue for enterprise accounts",
      "Dedicated engineer for RMA requests",
      "99.9% system uptime guarantee",
      "On-site support available in 48 states",
    ],
  },
  secure: {
    title: "Secure Comms",
    body: "All transmissions are encrypted and stored locally in your secure browser vault. No data leaves your device. Your specifications and business data are protected at rest.",
  },
  catalogLinkText: "Browse Hardware Catalog →",
};

export function loadContactContent(): ContactContent {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return structuredClone(DEFAULT_CONTACT_CONTENT);
    const p = JSON.parse(raw) as Partial<ContactContent>;
    const d = DEFAULT_CONTACT_CONTENT;
    return {
      hero: { ...d.hero, ...p.hero },
      cardLabels: { ...d.cardLabels, ...p.cardLabels },
      form: {
        ...d.form,
        ...p.form,
        reasons:
          p.form?.reasons?.length ? p.form.reasons : d.form.reasons,
      },
      sla: {
        title: p.sla?.title ?? d.sla.title,
        items: p.sla?.items?.length ? p.sla.items : d.sla.items,
      },
      secure: { ...d.secure, ...p.secure },
      catalogLinkText: p.catalogLinkText ?? d.catalogLinkText,
    };
  } catch {
    return structuredClone(DEFAULT_CONTACT_CONTENT);
  }
}

export function saveContactContent(content: ContactContent): void {
  localStorage.setItem(LS_KEY, JSON.stringify(content));
  window.dispatchEvent(new Event("axiom-contact-updated"));
}

export function useContactContent() {
  const [content, setContent] = useState<ContactContent>(loadContactContent);

  const reload = useCallback(() => setContent(loadContactContent()), []);

  useEffect(() => {
    window.addEventListener("axiom-contact-updated", reload);
    return () => window.removeEventListener("axiom-contact-updated", reload);
  }, [reload]);

  return content;
}
