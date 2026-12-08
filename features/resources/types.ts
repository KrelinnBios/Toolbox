export type Resource = {
  name: string;
  url: string;
  desc: string;
  group: string | null;
  applicationId?: string;
  expiresAt?: number | null;
};

export type ResourceCategory = {
  id: string;
  label: string;
  items: Resource[];
  promotions?: Resource[];
};
