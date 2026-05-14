export interface VisitProof {
  id: string;
  proofNumber: string;
  status: 'pending' | 'generated' | 'sent' | string;
  visitId: string;
  createdAt: string;
  generatedAt: string | null;
  pdfUrl: string | null;
  emailAddress: string;
  collaboratorId: string;
}