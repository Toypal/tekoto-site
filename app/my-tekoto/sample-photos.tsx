export default function SamplePhotos(){return (<section className="offer-photos" aria-label="UK sample photographs">
         <h3>The two-module system in a van</h3>
         <p>These photos show our UK sample. Your written specification confirms the finish and equipment included.</p>
         <div className="offer-photo-grid">{[
           ['uk-sample-living-wide.jpg','Living and dining area'],
           ['uk-sample-bed-raised.jpg','Sleeping area'],
           ['uk-sample-cabinet-open.jpg','Cabinet storage'],
         ].map(([file,caption])=><figure key={file}><a href={'/images/'+file} target="_blank" rel="noopener noreferrer" aria-label={'View full-size photo: '+caption}><img src={'/images/'+file} alt={caption+' in the UK sample van'}/></a><figcaption>{caption}</figcaption></figure>)}</div>
       </section>);}
