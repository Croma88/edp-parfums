export function AuthShell({ title, intro, children, aside }: { title: string; intro?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="container-site grid gap-16 pb-24 pt-12 sm:pt-20 lg:grid-cols-[440px_1fr] lg:gap-28">
      <div>
        <h1 className="text-[46px] sm:text-[58px]">{title}</h1>
        {intro ? <p className="mt-3 text-[15px] text-stone-600">{intro}</p> : null}
        <div className="mt-10">{children}</div>
      </div>
      {aside ? <div className="hidden lg:block">{aside}</div> : null}
    </div>
  );
}

export function AccountBenefits() {
  return (
    <div className="arch flex h-full min-h-[520px] flex-col justify-end bg-champagne p-12">
      <p className="font-serif text-[32px] leading-tight">With an account you can</p>
      <ul className="mt-6 space-y-3 text-[14.5px] text-stone-700">
        <li>Follow every order from payment to your door</li>
        <li>Keep a wishlist across your phone and laptop</li>
        <li>Save delivery addresses for faster checkout</li>
        <li>Review the fragrances you have bought</li>
      </ul>
    </div>
  );
}
