import config from './config.js';
navigator.serviceWorker?.register('sw.js');
const V='https://www.gstatic.com/firebasejs/10.14.1/';
const box=document.createElement('div');
box.style.cssText='position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--tx);overflow:auto;padding:24px 16px;display:none';
document.body.append(box);
const btn=document.createElement('button');btn.textContent='الأصدقاء';
document.querySelector('.drawer h2').after(btn);
let paint=()=>{box.innerHTML='<p>خاص الإنترنت وإعداد config.js</p><button data-f="x">رجوع</button>'};
btn.onclick=()=>{box.style.display='block';paint()};
box.addEventListener('click',e=>{if(e.target.closest('[data-f="x"]'))box.style.display='none'});
const[{initializeApp},A,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+`firebase-${n}.js`)));
const app=initializeApp(config),auth=A.getAuth(app),db=F.getFirestore(app);
const ref=(...p)=>F.doc(db,...p);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
let me=null,mine=null;
async function setup(){
  const s=await F.getDoc(ref('users',me.uid));mine=s.data();
  if(!mine){
    const name=(prompt('سمية مستعارة (بلا سميتك الكاملة)')||'صاحب').slice(0,20);
    const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
    mine={name,code,score:0,streak:0};
    await F.setDoc(ref('codes',code),{uid:me.uid});
    await F.setDoc(ref('users',me.uid),mine);
  }
  mine.score=score(today)||0;mine.streak=streak(d=>score(d)>=50);
  await F.setDoc(ref('users',me.uid),mine);
}
paint=async()=>{
  const back='<button data-f="x">رجوع</button><h2>الأصدقاء</h2>';
  if(!me){box.innerHTML=back+'<button class="p" data-f="in">دخول بـ Google</button>';return}
  try{
    await setup();
    const list=(await F.getDocs(F.collection(db,'users',me.uid,'friends'))).docs;
    const rows=await Promise.all(list.map(async d=>{
      const f=d.data(),id=h(d.id),del=`<button data-f="del" data-id="${id}">حيد</button>`;
      if(f.status=='in')return`<div class="c">${h(f.name)} صيفط ليك طلب <button class="p" data-f="ok" data-id="${id}">قبل</button>${del}</div>`;
      if(f.status=='out')return`<div class="c">طلب فالانتظار ${del}</div>`;
      const u=(await F.getDoc(ref('users',d.id))).data();
      return u?`<div class="c"><b>${h(u.name)}</b> · ${h(u.score)}/100 · سلسلة ${h(u.streak)} ${del}</div>`:'';
    }));
    box.innerHTML=back+`<p>الكود ديالك: <b>${h(mine.code)}</b></p><input id="fc" placeholder="كود صاحبك" maxlength="8"><button class="p" data-f="add">صيفط طلب</button>${rows.join('')}<p><button data-f="out">خروج</button> <button data-f="wipe">مسح الحساب</button></p>`;
  }catch(err){box.innerHTML=back+`<p>وقع مشكل: ${h(err.code||err.message)}</p>`}
};
async function unlink(id){const b=F.writeBatch(db);b.delete(ref('users',me.uid,'friends',id));b.delete(ref('users',id,'friends',me.uid));await b.commit()}
box.addEventListener('click',async e=>{
  const t=e.target.closest('[data-f]');if(!t||t.dataset.f=='x')return;
  const k=t.dataset.f,id=t.dataset.id;
  try{
    if(k=='in')await A.signInWithPopup(auth,new A.GoogleAuthProvider());
    if(k=='out')await A.signOut(auth);
    if(k=='add'){
      const c=box.querySelector('#fc').value.trim().toUpperCase();if(!c)return;
      const to=(await F.getDoc(ref('codes',c))).data()?.uid;
      if(!to||to==me.uid)return alert('كود ماشي صحيح');
      const b=F.writeBatch(db);
      b.set(ref('users',me.uid,'friends',to),{status:'out'});
      b.set(ref('users',to,'friends',me.uid),{status:'in',name:mine.name});
      await b.commit();
    }
    if(k=='ok'){const b=F.writeBatch(db);b.update(ref('users',me.uid,'friends',id),{status:'ok'});b.update(ref('users',id,'friends',me.uid),{status:'ok'});await b.commit()}
    if(k=='del')await unlink(id);
    if(k=='wipe'&&confirm('تمسح الحساب؟')){
      await A.reauthenticateWithPopup(me,new A.GoogleAuthProvider());
      for(const d of(await F.getDocs(F.collection(db,'users',me.uid,'friends'))).docs)await unlink(d.id);
      await F.deleteDoc(ref('codes',mine.code));await F.deleteDoc(ref('users',me.uid));await A.deleteUser(me);
    }
    paint();
  }catch(err){alert(err.code||err.message)}
});
A.onAuthStateChanged(auth,u=>{me=u;if(box.style.display=='block')paint()});
