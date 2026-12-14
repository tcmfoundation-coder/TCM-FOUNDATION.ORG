import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

// An External Links value is either a destination off this site or a route on
// it (`/resources/downloads`), so a foundation with no payment processor yet
// can still point Donate somewhere real instead of showing "Coming Soon".
// `//host` is rejected: it starts with a slash but resolves to another domain.
// The web side mirrors this rule in apps/web/src/lib/site-link.ts to decide
// whether the rendered link stays in the same tab. 2048 is the length @IsUrl
// defaulted to, kept here so an over-long value is still refused.
const SITE_OR_EXTERNAL_HREF = /^(\/(?!\/)[^\s]+|https?:\/\/[^\s]+)$/i;

// A YouTube video watch/Shorts/embed/live link (or youtu.be short link), used
// to show the homepage TCM TV preview. Channel and playlist URLs are not video
// previews, so they are rejected rather than saved as a silently broken card.
const YOUTUBE_VIDEO_URL =
  /^https?:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|embed\/|live\/)[A-Za-z0-9_-]{11}(?:[?&#/][^\s]*)?|youtu\.be\/[A-Za-z0-9_-]{11}(?:[?&#/][^\s]*)?)$/i;

const HERO_IMAGE_LIMIT = 10;

// One homepage hero slide. The URL is the public delivery address of an
// uploaded image (MediaPicker stores the PUBLIC Cloudinary secureUrl), but
// the same site-or-external rule as the link fields applies so a bad paste
// is refused at the boundary. `alt` is carried along from the Media Library
// record; the hero renders the photo as a decorative background, so the text
// is never shown, but keeping it makes the stored slide self-describing.
export class HeroImageDto {
  @IsString()
  @MaxLength(2048)
  @Matches(SITE_OR_EXTERNAL_HREF, {
    message:
      'Hero image must be a full URL (https://…) or an on-site path starting with /',
  })
  url?: string;

  @IsString()
  @MaxLength(300)
  alt?: string;
}

// Every field is optional and independently nullable — a PATCH only
// touches the keys it actually sends (see SiteSettingsService.update),
// and an admin can explicitly clear a value by sending null (e.g. to
// remove a URL once it's no longer valid) without affecting the rest of
// the singleton row. Mirrors every field the SiteSettings model actually
// has (schema.prisma) — nothing invented, nothing restricted beyond what
// the model itself exposes.
export class UpdateSiteSettingsDto {
  @IsOptional()
  @IsObject()
  navigation?: Record<string, unknown> | null;

  @IsOptional()
  @IsObject()
  footer?: Record<string, unknown> | null;

  @IsOptional()
  @IsObject()
  newsletterConfig?: Record<string, unknown> | null;

  @IsOptional()
  @IsObject()
  tcmHubPopup?: Record<string, unknown> | null;

  @IsOptional()
  @IsObject()
  brandTokens?: Record<string, unknown> | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(HERO_IMAGE_LIMIT, {
    message: `Up to ${HERO_IMAGE_LIMIT} hero images`,
  })
  @ValidateNested({ each: true })
  @Type(() => HeroImageDto)
  heroImages?: HeroImageDto[] | null;

  @IsOptional()
  @MaxLength(2048)
  @Matches(SITE_OR_EXTERNAL_HREF, {
    message:
      'TCM TV must be a full URL (https://…) or an on-site path starting with /',
  })
  tcmTvUrl?: string | null;

  @IsOptional()
  @MaxLength(2048)
  @Matches(YOUTUBE_VIDEO_URL, {
    message:
      'TCM TV preview must be a YouTube video link (youtube.com/watch?v=…, youtu.be/…, or a Shorts link)',
  })
  tcmTvVideoUrl?: string | null;

  @IsOptional()
  @MaxLength(2048)
  @Matches(SITE_OR_EXTERNAL_HREF, {
    message:
      'Learning Hub must be a full URL (https://…) or an on-site path starting with /',
  })
  learningHubUrl?: string | null;

  @IsOptional()
  @MaxLength(2048)
  @Matches(SITE_OR_EXTERNAL_HREF, {
    message:
      'Donate must be a full URL (https://…) or an on-site path starting with /',
  })
  donateUrl?: string | null;

  @IsOptional()
  @IsEmail()
  contactEmail?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  contactPhone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  tagline?: string | null;

  // About-page editorial copy. Multi-paragraph: the About page splits each
  // value on blank lines, so an admin writes paragraphs the same way they
  // would in any text box.
  @IsOptional()
  @IsString()
  @MaxLength(600)
  aboutVision?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  aboutMission?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(6000)
  aboutHistory?: string | null;
}
