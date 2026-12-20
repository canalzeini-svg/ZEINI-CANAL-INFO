import ZeiniSite from "@/components/ZeiniSite";
import { getSiteData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getSiteData();

  return (
    <ZeiniSite
      articles={data.articles}
      broadcasts={data.broadcasts}
      audios={data.audios}
      ticker={data.ticker}
      schedule={data.schedule}
      types={data.types}
      listeners={data.listeners}
      subscriberCount={data.subscriberCount}
      radioOnAir={data.onAir}
      demoReset={data.demoReset}
      socialLinks={data.socialLinks}
      radioConfig={data.radioConfig}
    />
  );
}
