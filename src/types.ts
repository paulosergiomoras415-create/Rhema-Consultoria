export type Availability = 'Disponível' | 'Sob Consulta' | 'Indisponível';

export interface Professional {
  id: string;
  name: string;
  category: string;
  phone: string;
  neighborhood: string;
  city: string;
  state: string;
  availability: Availability;
  description: string;
  photo: string;
}

export interface BrandSettings {
  brandName: string;
  brandSubtitle: string;
  mainWhatsapp: string;
  logo: string;
  adminPassword: string;
}

export type AdminTab = 'profissionais' | 'marca' | 'drive';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  text: string;
}

export type ServiceLocationType = '' | 'Residência' | 'Empresa' | 'Outro';

export interface ServiceRequestDetails {
  locationType: ServiceLocationType;
  description: string;
}
