import { defaults, addJob, updateJob, addAction, transition, addInbox, updateProfile, type State } from "./career";
const key="private-workspace";
export async function read(db:D1Database):Promise<{state:State,revision:number}>{
 const row=await db.prepare("SELECT data, revision FROM workspace WHERE id=?").bind(key).first<{data:string,revision:number}>();
 return row?{state:JSON.parse(row.data),revision:row.revision}:{state:structuredClone(defaults),revision:-1};
}
export async function mutate(db:D1Database,operation:string,args:any,agent=false){
 for(let i=0;i<5;i++){
  const {state,revision}=await read(db);let result:any;
  switch(operation){
    case "add_job":result=addJob(state,args);break;
    case "update_job": {
      if(agent&&["Approved","Applied","Interviewing","Offer"].includes(args.patch?.stage))throw Error("Use approved action completion or user confirmation to record external outcomes.");
      result=updateJob(state,args.id,args.patch||{});break;
    }
    case "initialize_profile":if(state.profile.resume.trim())throw Error("Profile already initialized; edit from Settings.");result=updateProfile(state,args);break;
    case "save_profile":if(agent)throw Error("Only the user can edit their candidate profile.");result=updateProfile(state,args);break;
    case "add_action":result=addAction(state,args);break;
    case "set_action_status":result=transition(state,args.id,args.status,args.evidence,agent);break;
    case "add_inbox":result=addInbox(state,args);break;
    case "review_inbox":{const m=state.inbox.find(x=>x.id===args.id);if(!m)throw Error("Message not found");m.status=args.status==="Replied"?"Replied":"Reviewed";result=m;break;}
    case "remove_job":{if(agent)throw Error("Only the user may remove jobs.");const id=args.id;if(state.actions.some(a=>a.jobId===id&&a.status!=="Cancelled"))throw Error("Cancel pending actions before removing this job.");state.jobs=state.jobs.filter(j=>j.id!==id);result={id};break;}
    default:throw Error("Unknown operation.");
  }
  const data=JSON.stringify(state);if(data.length>8_000_000)throw Error("Workspace storage limit reached.");
  const changed=revision===-1?await db.prepare("INSERT OR IGNORE INTO workspace(id,data,revision) VALUES (?,?,0)").bind(key,data).run():await db.prepare("UPDATE workspace SET data=?,revision=revision+1 WHERE id=? AND revision=?").bind(data,key,revision).run();
  if(changed.meta.changes)return {state,result};
 }
 throw Error("Workspace changed repeatedly; refresh and try again.");
}
