export const stages = ["Discovered","Shortlisted","Resume ready","Approved","Applied","Interviewing","Offer","Closed"] as const;
export type Stage = typeof stages[number];
export const sponsorships = ["Confirmed transfer","Sponsorship stated","Historical sponsor","Unknown","No sponsorship"] as const;
export type Sponsorship = typeof sponsorships[number];
export type Job = { id:string; title:string; company:string; location:string; salary:string; url:string; sponsorship:Sponsorship; evidence:string; description:string; stage:Stage; created:string; updated:string; tailored:string; recruiter:string; notes:string; appliedAt:string; followUp:string };
export type Action = {id:string; type:"Application"|"Email"|"Interview"; title:string; jobId:string; recipient:string; body:string; status:"Draft"|"Approved"|"Completed"|"Cancelled"; created:string; evidence:string; start:string; end:string};
export type Activity = { id:string; text:string; at:string };
export type Inbox = {id:string; from:string; subject:string; body:string; date:string; jobId:string; status:"New"|"Reviewed"|"Replied"; messageId:string};
export type Profile={name:string; headline:string; location:string; skills:string; salary:string; resume:string; searchRoles:string; email:string; workAuthorization:string; availability:string; mode:string};
export type State={jobs:Job[]; actions:Action[]; activity:Activity[]; inbox:Inbox[]; profile:Profile};
export const defaults:State={jobs:[],actions:[],activity:[],inbox:[],profile:{name:"",headline:"Senior Software Engineer",location:"Atlanta metro or remote from Georgia",skills:"Java, J2EE, Spring MVC, Spring Security, REST, AngularJS, JavaScript, SQL, MongoDB, Jenkins, Maven, Redis, Hibernate, JUnit, Mockito",salary:"130000",resume:"",searchRoles:"Senior Software Engineer, Senior Java Developer, Backend Engineer, Lead Software Engineer",email:"",workAuthorization:"Seeking employers open to H-1B sponsorship or transfer; status to confirm",availability:"Weekdays, US Eastern Time",mode:"Review before applying, sending or scheduling"}};
export const stamp=()=>new Date().toISOString();
export const uid=()=>crypto.randomUUID();
const clean=(v:unknown,max=9000)=>typeof v==="string"?v.trim().slice(0,max):"";
const url=(v:unknown)=>{try{const u=new URL(clean(v,2000));return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}};
const note=(s:State,text:string)=>{s.activity.unshift({id:uid(),text,at:stamp()});s.activity=s.activity.slice(0,150)};
export const addJob=(s:State,v:any)=>{
 const title=clean(v.title,160),company=clean(v.company,160),link=url(v.url);
 if(!title||!company||!link)throw Error("Company, title and a valid application URL are required.");
 const duplicate=s.jobs.find(j=>j.url===link||(j.title.toLowerCase()===title.toLowerCase()&&j.company.toLowerCase()===company.toLowerCase()&&j.location.toLowerCase()===clean(v.location,150).toLowerCase()));
 if(duplicate)return duplicate;
 if(s.jobs.length>=500)throw Error("Job limit reached.");
 const sponsorship=sponsorships.includes(v.sponsorship)?v.sponsorship:"Unknown";
 const evidence=clean(v.evidence,3000);
 if(sponsorship!=="Unknown"&&!evidence)throw Error("Add evidence for sponsorship classification.");
 const j:Job={id:uid(),title,company,location:clean(v.location,150),salary:clean(v.salary,100),url:link,sponsorship,evidence,description:clean(v.description,26000),stage:"Discovered",created:stamp(),updated:stamp(),tailored:"",recruiter:clean(v.recruiter,300),notes:clean(v.notes,3000),appliedAt:"",followUp:""};
 s.jobs.unshift(j);note(s,"Added "+title+" at "+company);return j;
};
export function updateJob(s:State,id:string,v:any){
 const j=s.jobs.find(j=>j.id===id);if(!j)throw Error("Job not found.");
 const old=j.stage; for(const key of ["title","company","location","salary","evidence","description","tailored","recruiter","notes","followUp","appliedAt"] as const)if(v[key]!==undefined)j[key]=clean(v[key],key==="description"||key==="tailored"?30000:3000);
 if(v.url!==undefined){const link=url(v.url);if(!link)throw Error("Invalid application URL");j.url=link;}
 if(v.sponsorship!==undefined){if(!sponsorships.includes(v.sponsorship))throw Error("Invalid sponsorship classification");j.sponsorship=v.sponsorship;}
 if(j.sponsorship!=="Unknown"&&!j.evidence)throw Error("Sponsorship evidence required.");
 if(v.stage!==undefined){if(!stages.includes(v.stage))throw Error("Invalid stage");j.stage=v.stage;}
 if(j.stage==="Applied"&&old!=="Applied"){if(!clean(v.notes,3000))throw Error("Record actual submission confirmation in notes before marking applied.");j.appliedAt=stamp();if(!j.followUp)j.followUp=new Date(Date.now()+5*86400000).toISOString().slice(0,10);}
 j.updated=stamp();if(old!==j.stage)note(s,j.company+" · "+j.stage);return j;
}
export function addAction(s:State,v:any){
 if(!["Application","Email","Interview"].includes(v.type))throw Error("Invalid action type.");
 const job=s.jobs.find(j=>j.id===v.jobId);if(!job)throw Error("Select a job.");
 const title=clean(v.title,180),body=clean(v.body,30000);if(!title||!body)throw Error("Title and content are required.");
 const recipient=clean(v.recipient,250);
 if(v.type==="Email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))throw Error("A valid recipient email is required.");
 const start=clean(v.start,50),end=clean(v.end,50);
 if(v.type==="Interview"&&(!start||!end||!(Date.parse(end)>Date.parse(start))))throw Error("Select a valid interview start and end.");
 const existing=s.actions.find(a=>a.jobId===job.id&&a.type===v.type&&a.title===title&&a.body===body&&a.status!=="Cancelled");if(existing)return existing;
 const a:Action={id:uid(),type:v.type,title,jobId:job.id,recipient,body,status:"Draft",created:stamp(),evidence:"",start,end};s.actions.unshift(a);note(s,"Prepared "+v.type.toLowerCase()+" draft for "+job.company);return a;
}
export function transition(s:State,id:string,status:string,evidence:string,agent=false){
 const a=s.actions.find(a=>a.id===id);if(!a)throw Error("Action not found.");
 if(!["Approved","Completed","Cancelled","Draft"].includes(status))throw Error("Invalid action status");
 if(a.status==="Completed")throw Error("Completed actions are immutable");
 if(agent&&status==="Approved")throw Error("Only the user may approve actions.");
 if(status==="Completed"&&(a.status!=="Approved"||!clean(evidence,3000)))throw Error("Approval and actual execution evidence required.");
 a.status=status as Action["status"];a.evidence=clean(evidence,3000);note(s,a.type+" · "+status+" · "+a.title);
 if(status==="Completed"&&a.type==="Application")updateJob(s,a.jobId,{stage:"Applied",notes:"Submission confirmation: "+a.evidence});
 if(status==="Completed"&&a.type==="Interview")updateJob(s,a.jobId,{stage:"Interviewing"});
 return a;
}
export function addInbox(s:State,v:any){
 const messageId=clean(v.messageId,300);if(!messageId)throw Error("Source message ID required.");
 const existing=s.inbox.find(x=>x.messageId===messageId);if(existing)return existing;
 if(!clean(v.subject,300)||!clean(v.from,300))throw Error("Sender and subject required.");
 const i:Inbox={id:uid(),messageId,from:clean(v.from,300),subject:clean(v.subject,300),body:clean(v.body,12000),date:clean(v.date,70)||stamp(),jobId:clean(v.jobId,80),status:"New"};
 s.inbox.unshift(i);note(s,"Recruitment email logged: "+i.subject);return i;
}
export function updateProfile(s:State,v:any){for(const k of Object.keys(s.profile) as (keyof Profile)[])if(v[k]!==undefined)s.profile[k]=clean(v[k],k==="resume"?50000:3000);note(s,"Candidate profile updated");return s.profile}
export const keywords=["Java","J2EE","Spring Boot","Spring MVC","Spring Security","Spring","Microservices","AWS","Azure","GCP","REST","Kafka","Docker","Kubernetes","SQL","MongoDB","React","AngularJS","Angular","TypeScript","JavaScript","Python","CI/CD","Jenkins","Terraform","System Design","Distributed Systems","PostgreSQL","Redis","GraphQL","Angular","JUnit","Mockito","Maven","Hibernate","JPA","Apache Spark","Glue","Lambda","EDI","Temporal","AI","LLM","RAG","Bedrock"];
export const includesTerm=(s:string,k:string)=>new RegExp("(^|[^a-z0-9])"+k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?=$|[^a-z0-9])","i").test(s);
export const fit=(description:string,profile:Profile)=>{const terms=[...new Set(keywords)].filter(k=>includesTerm(description,k));const all=profile.resume+" "+profile.skills;const matched=terms.filter(k=>includesTerm(all,k));return {matched,missing:terms.filter(k=>!matched.includes(k)),score:terms.length?Math.round(100*matched.length/terms.length):null}};
export function tailor(resume:string,description:string){if(!resume.trim())throw Error("Add your actual master resume first.");
 const terms=keywords.filter(k=>includesTerm(description,k));
 // Reorder existing contiguous bullet lists only, preserving all facts and sections.
 const lines=resume.split("\n"); const out:string[]=[];let bullets:string[]=[];
 const score=(line:string)=>terms.filter(k=>includesTerm(line,k)).length;
 const flush=()=>{out.push(...bullets.map((x,i)=>({x,i})).sort((a,b)=>score(b.x)-score(a.x)||a.i-b.i).map(x=>x.x));bullets=[]};
 for(const l of lines){if(/^\s*[-•*]\s/.test(l))bullets.push(l);else{flush();out.push(l)}}flush();return out.join("\n");
}
