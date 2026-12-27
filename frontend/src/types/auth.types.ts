export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";

export type City =
  | "Bengaluru"
  | "Mumbai"
  | "Delhi"
  | "Hyderabad"
  | "Chennai"
  | "Pune";

export type Allergen =
  | "gluten"
  | "tree_nut"
  | "peanut"
  | "soy"
  | "dairy"
  | "egg"
  | "shellfish";

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface UserProfile {
  id: number;
  userId: number;
  diet: Diet;
  allergens: Allergen[];
  city: City;
  defaultBudget: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  diet: Diet;
  allergens: Allergen[];
  city: City;
  defaultBudget: number;
}

export interface AuthResponse {
  token: string;
  user: User;
  profile: UserProfile;
}

export interface CurrentUserResponse {
  user: User;
  profile: UserProfile;
}
