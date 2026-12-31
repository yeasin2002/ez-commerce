import {
  IconBrandFacebook,
  IconBrandInstagram,
  IconBrandTwitter,
  IconBrandYoutube,
} from "@tabler/icons-react";

export const BRANDING = {
  title: "EzCommerce",
  logo: "/logo.jpeg",
  description: `The home of authentic products`,
  slogan: "Shop smarter, live better",
};

/** The profile addresses are store details, which the owner edits in the admin. */
export const SOCIAL_CONTACT = [
  { name: "Facebook", icon: IconBrandFacebook, field: "facebook_url" },
  { name: "Instagram", icon: IconBrandInstagram, field: "instagram_url" },
  { name: "Twitter", icon: IconBrandTwitter, field: "twitter_url" },
  { name: "Youtube", icon: IconBrandYoutube, field: "youtube_url" },
] as const;
