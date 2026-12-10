export type UserRole = 'ADMIN' | 'PROPERTY_MANAGER' | 'TENANT';

export interface RentalHistoryItem {
  id: string;
  address: string;
  landlordName: string;
  period: string;
  monthlyRent: number;
  notes?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'Active' | 'Suspended';
  phone: string;
  occupation?: string;
  annualIncome?: number;
  emergencyContact?: string;
  rentalHistory?: RentalHistoryItem[];
  createdAt: string;
}

export type PropertyStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RENTED';
export type PropertyType = 'Apartment' | 'Loft' | 'Townhouse' | 'Penthouse' | 'Studio';

export interface Property {
  id: string;
  managerId: string;
  managerName?: string;
  title: string;
  address: string;
  city: string;
  neighborhood: string;
  propertyType: PropertyType;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  monthlyRent: number;
  description: string;
  amenities: string[];
  imageUrl: string;
  status: PropertyStatus;
  adminNote?: string;
  viewsCount: number;
  inquiriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface RentalApplication {
  id: string;
  propertyId: string;
  propertyTitle?: string;
  propertyAddress?: string;
  monthlyRent?: number;
  tenantId: string;
  tenantName?: string;
  tenantEmail?: string;
  managerId: string;
  moveInDate: string;
  leaseTermMonths: number;
  monthlyIncome: number;
  occupants: number;
  message: string;
  status: ApplicationStatus;
  managerNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type AgreementStatus =
  | 'DRAFT'
  | 'PENDING_SIGNATURE'
  | 'ACTIVE'
  | 'RENEWAL_REQUESTED'
  | 'TERMINATED';

export interface RentalAgreement {
  id: string;
  propertyId: string;
  propertyTitle?: string;
  tenantId: string;
  tenantName?: string;
  managerId: string;
  managerName?: string;
  applicationId?: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  securityDeposit: number;
  platformFeeAmount: number;
  terms: string;
  status: AgreementStatus;
  tenantSignedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  senderId: string;
  senderName?: string;
  receiverId: string;
  propertyId?: string;
  content: string;
  isRead: boolean;
  sentAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  category: 'APPLICATION' | 'AGREEMENT' | 'LISTING' | 'MESSAGE' | 'SYSTEM';
  title: string;
  message: string;
  targetTab?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  category: 'USERS' | 'LISTINGS' | 'APPLICATIONS' | 'AGREEMENTS' | 'MESSAGES' | 'SETTINGS';
  action: string;
  detail: string;
  timestamp: string;
}

export interface SystemSettings {
  platformName: string;
  supportEmail: string;
  autoApproveListings: boolean;
  allowTenantRegistration: boolean;
  platformFeePercent: number;
  defaultDepositMonths: number;
  maxActiveApplicationsPerTenant: number;
  maintenanceBannerEnabled: boolean;
  maintenanceBannerMessage: string;
  updatedAt: string;
}

export interface RealEstateState {
  currentUserId: string;
  users: UserAccount[];
  properties: Property[];
  applications: RentalApplication[];
  agreements: RentalAgreement[];
  messages: Message[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
  settings: SystemSettings;
}
