export interface JournalMetadata {
  slug: string;
  title?: string;
  date: string;
  excerpt?: string;
  externalLink?: string;  // If present, link to external URL (e.g., Substack)
  image?: string;         // a wide picture (16:9) for the list, in public/images/previews/
}

export interface JournalEntry extends JournalMetadata {
  content: string;
}

