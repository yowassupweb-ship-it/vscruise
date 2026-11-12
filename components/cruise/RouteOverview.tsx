export default function RouteOverview({stops}:{stops:string[]}){
 if(!stops.length)return null;
 return <section className="route-overview" id="cr-route" aria-labelledby="route-overview-title">
  <h2 id="route-overview-title">Ваш маршрут</h2>
  <ol className="route-overview__stops">{stops.map((place,i)=><li key={`${i}-${place}`}><span className="route-overview__number" aria-hidden="true">{i+1}</span><span>{place}</span></li>)}</ol>
 </section>;
}
