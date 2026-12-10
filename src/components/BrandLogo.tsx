export function BrandLogo({ className = "h-10 w-10" }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}organizeme-logo.svg`} alt="OrganizeMe" className={className} />;
}
