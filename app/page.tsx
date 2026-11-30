"use client";
// React migration assisted by OpenAI Codex; see MIGRATION.md.
import { LEVELS as stages, type User, type Leader, type Game } from "@/lib/game";
import { SocialLogin, MfaLogin, SecurityPanel } from "@/components/auth-controls";
import Link from "next/link";
import { PasswordReset } from "@/components/password-reset";
import { Avatar, ProfilePicture } from "@/components/profile-picture";
import { GameAppearancePicker, GameThemePicker } from "@/components/game-theme";
import { clearSession, setCurrentGame, setCurrentUser } from "@/lib/store";
import { useAppDispatch, useAppSelector } from "@/lib/store-hooks";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowLeft, Volume2, VolumeX, Maximize2, Trophy, LogOut, Eye, EyeOff, Leaf, Flame, Clock3, Heart, Sparkles, X, Play, RotateCcw, Check, Pause, LockKeyhole, Star, CircleHelp, Settings2, Map, Zap, Flag, Coins } from "lucide-react";

async function api(action:string,body?:unknown){const response=await fetch(`/api/${action}`,{method:body===undefined?"GET":"POST",headers:body===undefined?{}:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json() as {user:User;game:Game;guest?:boolean;players:Leader[];current:Leader;reward:number;mfaRequired?:boolean;mfaPending?:boolean;challenge:string;secret?:string;uri?:string;error?:string};if(!response.ok)throw Error(data.error||"Please try again.");return data}
export default function Home(){
 const dispatch=useAppDispatch();
 const user=useAppSelector(state=>state.account.user),game=useAppSelector(state=>state.game.current);
 const setUser=(value:User|null)=>dispatch(setCurrentUser(value));
 const setGame=(value:Game|null)=>dispatch(setCurrentGame(value));
 const [initialMfaSetup,setInitialMfaSetup]=useState<{secret:string;uri:string}|null>(null);
 const [initialMfaError,setInitialMfaError]=useState("");
 const [setupMfa,setSetupMfa]=useState(false);
 const [mfaRequired,setMfaRequired]=useState(false),[securityOpen,setSecurityOpen]=useState(false);
 const [checkingSession,setCheckingSession]=useState(true);
 const [guest,setGuest]=useState(false);
 const [pendingRegistration,setPendingRegistration]=useState<{email:string;challenge:string}|null>(null);
 const [loginHint,setLoginHint]=useState("");
 const [resettingPassword,setResettingPassword]=useState(false);
 const [screen,setScreen]=useState("intro"),[register,setRegister]=useState(false),[showPassword,setShowPassword]=useState(false),[muted,setMuted]=useState(true),[paused,setPaused]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[dialog,setDialog]=useState<string|null>(null),[leaders,setLeaders]=useState<Leader[]>([]),[remaining,setRemaining]=useState(45),[imageFailed,setImageFailed]=useState(false);
 const [soundOn,setSoundOn]=useState(false),[fx,setFx]=useState<{kind:string;points:number;coins:number;id:number}|null>(null);
 const [leaderSort,setLeaderSort]=useState("scores"),[leaderLoading,setLeaderLoading]=useState(false),[leaderError,setLeaderError]=useState(""),[myRank,setMyRank]=useState<Leader|null>(null);
 const [profileName,setProfileName]=useState("");
 const [settingsMessage,setSettingsMessage]=useState<{text:string;error:boolean}|null>(null);
 const leaderRequest=useRef(0);
 const audioContext=useRef<AudioContext|null>(null);
 const video=useRef<HTMLVideoElement>(null),lock=useRef(false),clockOffset=useRef(0),answerRef=useRef<(n:number)=>void>(()=>{});
 useEffect(()=>{const authResult=new URLSearchParams(window.location.search).get("auth");api("session").then(data=>{setUser(data.user??null);setGuest(!!data.guest);const view=new URLSearchParams(window.location.search).get("view");if(view==="menu"||view==="auth"&&data.guest)setScreen("menu");if(authResult==="success"){setScreen("menu");try{if(sessionStorage.getItem("bq-setup-mfa")==="yes")void openAuthenticatorSetup();sessionStorage.removeItem("bq-setup-mfa")}catch{}}if(data.game)updateGame(data.game)}).catch(async()=>{dispatch(clearSession());try{const pending=await api("mfa-status");if(pending.mfaPending){setMfaRequired(true);setScreen("auth")}}catch{}}).finally(()=>setCheckingSession(false))},[]);
 useEffect(()=>{const result=new URLSearchParams(window.location.search).get("auth");if(!result){if(new URLSearchParams(window.location.search).get("view")==="auth")setScreen("auth");return}setScreen("auth");if(result==="mfa")setMfaRequired(true);if(result==="failed")setError("Third-party sign-in failed or was cancelled. Please try again.");if(result==="unconfigured")setError("This sign-in provider is awaiting server configuration.");window.history.replaceState({},"",window.location.pathname)},[]);
 function updateGame(value:Game){clockOffset.current=value.serverNow-Date.now();setGame(value);setImageFailed(false);setRemaining(Math.max(0,Math.ceil((value.pausedRemainingMs??(value.deadline-value.serverNow))/1000)))}
 useEffect(()=>{if(screen!=="game"||game?.status!=="playing")return;const tick=()=>{const time=Math.max(0,Math.ceil((game.deadline-Date.now()-clockOffset.current)/1000));setRemaining(time);if(time===0&&!lock.current)answerRef.current(-1)};tick();const timer=setInterval(tick,200);return()=>clearInterval(timer)},[screen,game?.status,game?.deadline]);
 useEffect(()=>{const onKey=(event:KeyboardEvent)=>{if(screen==="game"&&!dialog&&!securityOpen&&/^[0-9]$/.test(event.key)){event.preventDefault();answerRef.current(Number(event.key))}if(event.key==="Escape"){setDialog(null);setSecurityOpen(false)}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[screen,dialog,securityOpen]);
 useEffect(()=>{if(!fx)return;const timer=setTimeout(()=>setFx(null),1700);return()=>clearTimeout(timer)},[fx]);
 useEffect(()=>{try{setSoundOn(localStorage.getItem("bq-sound")==="on")}catch{}},[]);
 function sound(kind:string,force=false){
  if(!soundOn&&!force)return;
  try{
   const context=audioContext.current||(audioContext.current=new AudioContext());context.resume().catch(()=>{});
   const notes=kind==="correct"?[523,659,784]:kind==="wrong"?[196,147]:[392];
   notes.forEach((frequency,index)=>{const oscillator=context.createOscillator(),gain=context.createGain();oscillator.type="sine";oscillator.frequency.value=frequency;const time=context.currentTime+index*.09;gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.075,time+.01);gain.gain.exponentialRampToValueAtTime(.001,time+.16);oscillator.connect(gain);gain.connect(context.destination);oscillator.start(time);oscillator.stop(time+.18)});
  }catch{}
 }
 function toggleSound(){const next=!soundOn;setSoundOn(next);try{localStorage.setItem("bq-sound",next?"on":"off")}catch{}if(next)sound("click",true)}
 function go(next:string){setScreen(next);setError("");setNotice("")}
 function openSettings(){
  if(!user)return;
  setProfileName(user.name);
  setSettingsMessage(null);
  setDialog("settings");
 }
 async function saveProfileName(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current)return;
  lock.current=true;
  setBusy(true);
  setSettingsMessage(null);
  try{
   const data=await api("profile-name",{name:profileName});
   setUser(data.user);
   setProfileName(data.user.name);
   setSettingsMessage({text:"Display name saved.",error:false});
  }catch(error){
   setSettingsMessage({text:(error as Error).message,error:true});
  }finally{
   lock.current=false;
   setBusy(false);
  }
 }
 function startNow(){sound("click");video.current?.pause();go(user||guest?"menu":"auth")}
 async function openAuthenticatorSetup(password?:string){
  setInitialMfaSetup(null);
  setInitialMfaError("");
  try{
   const {secret,uri}=await api("mfa-setup",{password});
   if(!secret||!uri)throw Error("Could not start authenticator setup.");
   setInitialMfaSetup({secret,uri});
  }catch(e){setInitialMfaError((e as Error).message)}
  setSecurityOpen(true);
 }
 async function sendRegistrationCode(email:string){
  if(lock.current)return;
  lock.current=true;
  setBusy(true);
  setError("");
  setNotice("");
  try{
   const data=await api("register",{username:email});
   setPendingRegistration({email,challenge:data.challenge});
   setNotice("Check your inbox for the verification code.");
  }catch(e){setError((e as Error).message)}
  finally{lock.current=false;setBusy(false)}
 }
 async function authenticate(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current)return;
  const formElement=event.currentTarget;
  const form=new FormData(formElement);
  const username=String(form.get("username")??"").trim();
  const password=String(form.get("password")??"");
  if(register&&!pendingRegistration){
   await sendRegistrationCode(username);
   return;
  }
  setError("");
  setNotice("");
  if(register&&password!==form.get("confirm")){
   setError("Your passwords don’t match. Try again!");
   return;
  }
  lock.current=true;
  setBusy(true);
  try{
   if(pendingRegistration&&register){
    await api("verify-registration",{username:pendingRegistration.email,challenge:pendingRegistration.challenge,code:form.get("code"),password});
    formElement.reset();
    setLoginHint(pendingRegistration.email);
    setPendingRegistration(null);
    setRegister(false);
    setNotice("Email verified. Your account is ready. Log in to play.");
   }else{
    const data=await api("login",{username,password});
    if(data.mfaRequired){dispatch(clearSession());setMfaRequired(true)}
    else{if(guest)setGame(null);setGuest(false);setUser(data.user);go("menu");if(setupMfa){setSetupMfa(false);await openAuthenticatorSetup(password)}}
   }
  }catch(e){setError((e as Error).message)}
  finally{lock.current=false;setBusy(false)}
 }
 async function play(action="start"){if(lock.current)return;sound("click");setFx(null);lock.current=true;setBusy(true);setError("");try{const data=await api(action,{});updateGame(data.game);if(data.user)setUser(data.user);go("game")}catch(e){setError((e as Error).message)}finally{lock.current=false;setBusy(false)}}
 function enterStage(index:number){
  if(game&&index===game.level){sound("click");go("game");return}
  if(game&&index===game.level+1&&game.status==="stagecomplete"){play("continue");return}
  if(index===0)play();
 }
 async function answer(digit:number){if(lock.current||game?.status!=="playing")return;lock.current=true;setBusy(true);setError("");try{const data=await api("answer",{answer:digit});
 const correct=data.game.completed>game.completed||["stagecomplete","victory"].includes(data.game.status);
 setFx({kind:correct?"correct":"wrong",points:Math.max(0,data.game.score-game.score),coins:data.reward||0,id:Date.now()});sound(correct?"correct":"wrong");updateGame(data.game);if(data.user)setUser(data.user)}catch(e){setError((e as Error).message)}finally{lock.current=false;setBusy(false)}}
 answerRef.current=answer;
 async function playAsGuest(){
  if(lock.current)return;
  lock.current=true;
  setBusy(true);
  setError("");
  try{
   const data=await api("guest",{});
   setGuest(true);
   setUser(null);
   if(data.game)updateGame(data.game);else setGame(null);
   go("menu");
  }catch(error){setError((error as Error).message)}
  finally{lock.current=false;setBusy(false)}
 }
 async function logout(){try{await api("logout",{});dispatch(clearSession());setGuest(false);setRegister(false);setResettingPassword(false);setFx(null);go("auth")}catch(e){setError((e as Error).message)}}
 async function leaderboard(sort=leaderSort){const request=++leaderRequest.current;setDialog("leaderboard");setLeaderSort(sort);setLeaderLoading(true);setLeaderError("");try{const data=await api("leaderboard?sort="+sort);if(request===leaderRequest.current){setLeaders(data.players);setMyRank(data.current)}}catch(e){if(request===leaderRequest.current)setLeaderError((e as Error).message)}finally{if(request===leaderRequest.current)setLeaderLoading(false)}}
 const Brand=({light=false}:{light?:boolean})=><div className={`brand ${light?"light":""}`}><span className="brand-icon">🍌</span><span>JUNGLE<span className="brand-small">DIGITS</span></span></div>;
 return <main className={screen==="intro"?"intro":`app screen-${screen}`}>
 {screen!=="intro"&&<div className="world-atmosphere" aria-hidden="true"><div className="canopy canopy-left"/><div className="canopy canopy-right"/>{Array.from({length:14},(_,i)=><i key={i} className="firefly" style={{"--i":i} as React.CSSProperties}/>)}<span className="drifting-leaf leaf-one"/><span className="drifting-leaf leaf-two"/></div>}
 {fx&&screen==="game"&&<div key={fx.id} className={`answer-effect ${fx.kind}`} aria-hidden="true">{fx.kind==="correct"?<><span className="points-pop">+{fx.points} <small className="coin-reward"><Coins size={23}/> +{fx.coins}</small></span>{fx.coins>0&&<span className="coin-collection">{Array.from({length:8},(_,i)=><span key={i} className="flying-coin" style={{"--i":i} as React.CSSProperties}><Coins size={24}/></span>)}</span>}{Array.from({length:22},(_,i)=><i className="confetti" key={i} style={{"--i":i} as React.CSSProperties}/>)}</>:<span className="wrong-pop">Try again</span>}</div>}
 {screen==="intro"?<>
  <video ref={video} className="intro-video" src="/intro.mp4" poster="/intro-poster.jpg" autoPlay loop muted={muted} playsInline onError={()=>setError("The video couldn’t load. You can still start your adventure.")}/><div className="intro-shade"/>
  <header className="intro-header"><Brand light/><div className="video-controls"><GameThemePicker/><GameAppearancePicker/><button aria-label={muted?"Enable sound":"Mute sound"} onClick={()=>{setMuted(!muted);video.current?.play().catch(()=>{})}}>{muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</button><button aria-label={paused?"Play intro":"Pause intro"} onClick={()=>{if(paused)video.current?.play().catch(()=>{});else video.current?.pause();setPaused(!paused)}}>{paused?<Play size={18}/>:<Pause size={18}/>}</button><button aria-label="Enter fullscreen" onClick={()=>document.documentElement.requestFullscreen?.().catch(()=>{})}><Maximize2 size={18}/></button></div></header>
  <section className="intro-content"><div className="intro-logo"><span className="logo-banana" aria-hidden="true">🍌</span><h1>JUNGLE<br/><em>DIGITS</em></h1></div><div className="intro-actions"><button className="primary start-button" disabled={checkingSession} onClick={startNow}><span className="play-triangle"><Play size={21} fill="currentColor"/></span>Start now <ArrowRight size={23}/></button></div>{error&&<p role="alert">{error}</p>}</section>

 </>:<>
  <header className="topbar"><button className="brand-button" aria-label="Jungle Digits home" onClick={()=>go(user||guest?"menu":"intro")}><Brand/></button><div className="top-right"><GameThemePicker/>{!user&&<GameAppearancePicker/>}{user&&<><div className="wallet nav-score" aria-label={`Best score: ${user.best.toLocaleString()}`} title="Best score"><Trophy size={23}/><b>{user.best.toLocaleString()}</b></div><div className="wallet" aria-label={`${user.coins||0} coins`} title="Coins"><Coins size={23}/><b key={user.coins}>{(user.coins||0).toLocaleString()}</b></div><button className="icon-button leaderboard-shortcut" aria-label="Leaderboard" onClick={()=>leaderboard()}><Trophy size={20}/></button></>}<button className={`sound-toggle ${soundOn?"enabled":""}`} aria-label={soundOn?"Mute game sounds":"Enable game sounds"} onClick={toggleSound}>{soundOn?<Volume2 size={20}/>:<VolumeX size={20}/>}</button>{user?<><button className="icon-button" aria-label="Account security" title="Account security" onClick={()=>{setInitialMfaSetup(null);setInitialMfaError("");setSecurityOpen(true)}}><LockKeyhole size={19}/></button><button className="icon-button" aria-label="Settings" title="Settings" aria-haspopup="dialog" onClick={openSettings}><Settings2 size={19}/></button><Link className="user-pill" href="/profile" aria-label="View profile" title="View profile"><span><Avatar name={user.name} avatar={user.avatar}/></span>{user.name}</Link><button className="icon-button" onClick={logout} aria-label="Log out"><LogOut size={19}/></button></>:guest?<button className="secondary guest-exit" disabled={busy} onClick={logout}>Exit guest mode</button>:null}</div></header>
  {screen==="auth"?<section className="auth-layout"><aside className="auth-story"><div className="mascot-scene"><span className="sparkle s1">✦</span><span className="sparkle s2">✧</span><img src="/monkey-guide.png" alt="Your cheerful monkey jungle guide"/><span className="mascot-shadow"/></div></aside>
   {mfaRequired?<MfaLogin onSuccess={value=>{if(guest)setGame(null);setGuest(false);setUser(value);setMfaRequired(false);go("menu")}} onCancel={()=>{setMfaRequired(false);setError("")}}/>:resettingPassword?<PasswordReset
    initialEmail={loginHint.includes("@")?loginHint:""}
    onCancel={()=>setResettingPassword(false)}
    onComplete={email=>{setLoginHint(email);setResettingPassword(false);setShowPassword(false);setNotice("Password updated. Log in with your new password.")}}
   />:<div className="auth-card"><div className="card-sprout"><Leaf size={23}/></div><h2>{register?"REGISTER":"LOGIN"}</h2><form key={pendingRegistration?"verify":register?"register":"login"} onSubmit={authenticate}>
    {pendingRegistration?<><p className="field-hint">Enter the code sent to <strong>{pendingRegistration.email}</strong>.</p><label>Email verification code<input name="code" autoComplete="one-time-code" pattern="[A-Fa-f0-9]{8}" maxLength={8} required disabled={busy}/></label></>:<label>{register?"Email address":"Username or email"}<input name="username" type={register?"email":"text"} autoComplete={register?"email":"username"} defaultValue={register?"":loginHint} placeholder={register?"you@example.com":"Username or email"} maxLength={254} required disabled={busy}/></label>}
    {(!register||pendingRegistration)&&<label>Password<span className="password-wrap"><input name="password" type={showPassword?"text":"password"} autoComplete={register?"new-password":"current-password"} placeholder="Password" required minLength={register?6:1} maxLength={128} disabled={busy}/><button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>}
    {register&&pendingRegistration&&<><label>Confirm password<input name="confirm" type={showPassword?"text":"password"} autoComplete="new-password" placeholder="Confirm password" required maxLength={128} disabled={busy}/></label><p className="field-hint">Use at least six characters with a letter and a number.</p></>}
    {!register&&<div className="mfa-login-option"><label><input type="checkbox" checked={setupMfa} onChange={e=>setSetupMfa(e.target.checked)} disabled={busy}/>Set up two-step verification after login</label><p>First time? After login, scan the QR code with your authenticator app. The app will then show a six-digit code.</p></div>}
    {error&&<p className="alert" role="alert">{error}</p>}{notice&&<p className="success" role="status"><Check size={17}/>{notice}</p>}
    <button className="primary full" disabled={busy}>{busy?"Loading...":register?(pendingRegistration?"Verify and create account":"Send verification code"):"Log in"}<ArrowRight size={20}/></button></form>
    {pendingRegistration&&<p className="auth-switch"><button type="button" disabled={busy} onClick={()=>sendRegistrationCode(pendingRegistration.email)}>Resend code</button>{" · "}<button type="button" disabled={busy} onClick={()=>{setPendingRegistration(null);setNotice("");setError("")}}>Change email</button></p>}
    {!register&&<p className="auth-switch"><button type="button" disabled={busy} onClick={()=>{setNotice("");setError("");setResettingPassword(true)}}>Forgot password?</button></p>}
    {!register&&<button type="button" className="secondary full guest-play" disabled={busy||checkingSession} onClick={playAsGuest}><Play size={18}/> Play as guest</button>}
    <SocialLogin setupMfa={setupMfa}/><p className="auth-switch">{register?"Have an account?":"New player?"} <button disabled={busy} onClick={()=>{setRegister(!register);setPendingRegistration(null);setError("");setNotice("")}}>{register?"Log in":"Register"}</button></p></div>}
  </section>:null}
  {screen==="menu"&&(user||guest)?<section className="menu-layout">
   <div className="menu-welcome"><div className="quest-callout"><h1>JUNGLE<br/><em>DIGITS</em></h1><div className="menu-actions"><button className="primary big-play" disabled={busy} onClick={()=>play()}><Play size={24} fill="currentColor"/>{busy?"Loading...":"Play"}<ArrowRight size={22}/></button>{game?.status==="playing"&&<button className="secondary" onClick={()=>go("game")}>Resume <ArrowRight size={17}/></button>}</div></div><div className="menu-benny"><div className="character-halo"/><img src="/monkey-guide.png" alt="Your monkey guide is ready to play"/><span className="floating-banana banana-one" aria-hidden="true">🍌</span><span className="floating-banana banana-two" aria-hidden="true">🍌</span></div></div>
   <div className="adventure-map monkey-map" role="group" aria-label="Stage selection"><button className="map-help monkey-map-help" onClick={()=>setDialog("rules")} aria-label="How to play"><CircleHelp size={18}/></button><svg className="monkey-trail" viewBox="0 0 900 200" preserveAspectRatio="none" aria-hidden="true"><path d="M90 120 C250 200 285 25 450 75 S680 185 810 110"/><path className="trail-highlight" d="M90 120 C250 200 285 25 450 75 S680 185 810 110"/></svg><span className="trail-banana trail-banana-one" aria-hidden="true">🍌</span><span className="trail-banana trail-banana-two" aria-hidden="true">🍌</span><div className="stage-grid monkey-stage-grid">{stages.map((stage,i)=>{
    const complete=!!game&&(game.level>i||game.level===i&&["stagecomplete","victory"].includes(game.status));
    const unlocked=i===0||!!game&&(game.level>=i||game.level===i-1&&game.status==="stagecomplete");
    const canEnter=i===0||!!game&&(game.level===i||game.level===i-1&&game.status==="stagecomplete");
    return <button type="button" className={`stage-card monkey-stage stage-${i} ${unlocked?"unlocked":"locked"} ${complete?"completed":""}`} key={stage.name} aria-label={`Stage ${i+1}: ${stage.name}${!unlocked?", locked":complete?", completed":""}`} aria-current={game?.level===i?"step":undefined} disabled={busy||!canEnter} onClick={()=>enterStage(i)}><span className="monkey-stage-shadow" aria-hidden="true"/><span className="monkey-frame" aria-hidden="true"><span className="monkey-halo"/><span className="monkey-ear ear-left"/><span className="monkey-ear ear-right"/><span className="monkey-face"><img src="/monkey-guide.png" alt="" draggable="false"/></span><span className="monkey-spark spark-one"/><span className="monkey-spark spark-two"/><span className="monkey-stage-number">{i+1}</span><span className="monkey-stage-state">{!unlocked?<LockKeyhole size={20}/>:complete?<Check size={21}/>:<Play size={18} fill="currentColor"/>}</span></span><span className="monkey-stars" aria-hidden="true">{[0,1,2].map(n=><Star key={n} size={24} fill={complete?"currentColor":"none"}/>)}</span></button>
   })}</div></div>
   {user&&<div className="menu-bottom"><button className="trophy-button" onClick={()=>leaderboard()}><Trophy size={24}/><span>LEADERBOARD</span><ArrowRight size={20}/></button></div>}{guest&&<p className="guest-note">Guest mode. Scores stay off the leaderboard.</p>}{error&&<p className="alert" role="alert">{error}</p>}
  </section>:null}
  {screen==="game"&&game?.status==="gameover"&&<section className="game-over-screen" aria-labelledby="game-over-title">
   <div className="result-card game-over-card">
    <span className="game-over-icon">{game.strikes>=3?<Heart size={30} aria-hidden="true"/>:<Clock3 size={30} aria-hidden="true"/>}</span>
    <h1 id="game-over-title">Game Over</h1>
    {game.feedback&&<p className="game-over-reason" role="status">{game.feedback}</p>}
    <dl className="game-over-stats">
     <div><dt>Final score</dt><dd>{game.score.toLocaleString()}</dd></div>
     <div><dt>Coins earned</dt><dd>{(game.coinsEarned||0).toLocaleString()}</dd></div>
    </dl>
    <div className="result-actions">
     <button className="primary" disabled={busy} onClick={()=>play()}><RotateCcw size={18}/> {busy?"Loading...":"Play again"}</button>
     <button className="secondary" disabled={busy} onClick={()=>go("menu")}>Main menu</button>
    </div>
    {error&&<p className="alert" role="alert">{error}</p>}
   </div>
  </section>}
  {screen==="game"&&game&&game.status!=="gameover"?<section className={`game-layout ${fx?.kind==="wrong"?"wrong-answer":""}`}><div className="game-heading"><button className="back-link" onClick={()=>go("menu")}><ArrowLeft size={17}/> Menu</button><span>STAGE 0{game.level+1} / 03</span><button className="back-link" onClick={()=>setDialog("rules")} aria-label="How to play"><CircleHelp size={17}/></button></div><div className="game-title"><div><h1>{game.config.name}</h1></div><div className="score"><Trophy size={22}/><span>SCORE<strong>{game.score.toLocaleString()}</strong></span></div></div>
   {(game.status==="playing"||game.status==="paused")&&<div className="game-controls">
    <button type="button" className="secondary" disabled={busy||(game.status==="playing"&&remaining===0)} onClick={()=>play(game.status==="paused"?"resume":"pause")}>
     {game.status==="paused"?<><Play size={16}/> Resume</>:<><Pause size={16}/> Pause</>}
    </button>
    <button type="button" className="secondary" disabled={busy} onClick={()=>play()}><RotateCcw size={16}/> Restart</button>
   </div>}
   {game.status==="playing"||game.status==="paused"?<><div className="play-hud"><span><Sparkles size={17}/> Puzzle {game.completed+1} of {game.config.count}</span><span className={game.streak>1?"streak active":"streak"}><Flame size={18}/>{game.streak} streak</span><span className={remaining<=10?"timer urgent":"timer"}><Clock3 size={18}/>{remaining}s</span></div><div className="progress-track"><div style={{width:`${remaining/game.config.time*100}%`}}/></div><div className="puzzle-board"><span className="board-corner corner-tl"/><span className="board-corner corner-tr"/><span className="board-corner corner-bl"/><span className="board-corner corner-br"/>{game.status==="paused"?<p className="image-error" role="status">Game paused</p>:imageFailed?<div className="image-error">The puzzle image couldn’t load.<button className="secondary" onClick={()=>setImageFailed(false)}>Try image again</button><button className="back-link" onClick={()=>play()}>Start a fresh adventure</button></div>:<img key={game.puzzle?.image} src={game.puzzle?.image} alt="Banana equation puzzle: work out the missing digit" onError={()=>setImageFailed(true)}/>}</div>
    <div className="answer-heading"><span>ANSWER</span><span>0-9</span></div><div className="keypad">{Array.from({length:10},(_,i)=><button key={i} disabled={busy||game.status==="paused"||remaining===0||imageFailed} onClick={()=>answer(i)} aria-label={`Answer ${i}`}>{i}</button>)}</div><div className="game-bottom"><p aria-live="polite">{busy?"Loading...":game.feedback||""}</p>{game.level===2&&<span className="lives" aria-label={`${3-game.strikes} lives remaining`}>{[0,1,2].map(i=><Heart key={i} size={19} fill={i<3-game.strikes?"currentColor":"none"}/>)}</span>}</div></>:<div className={`result-card result-${game.status}`}><span className="result-icon">{game.status==="victory"?"🏆":game.status==="stagecomplete"?"🌟":"🌱"}</span><h2>{game.status==="victory"?"VICTORY":"STAGE CLEARED"}</h2><strong className="result-score">{game.score.toLocaleString()} <small>points</small></strong><div className="result-coins"><Coins size={26}/><strong>+{game.coinsEarned||0}</strong></div><div className="result-actions"><button className="primary" disabled={busy} onClick={()=>play(game.status==="stagecomplete"?"continue":"start")}>{busy?"Loading...":game.status==="stagecomplete"?"Next stage":"Play again"}{game.status==="stagecomplete"?<ArrowRight size={19}/>:<RotateCcw size={19}/>}</button><button className="secondary" onClick={()=>go("menu")}>Menu</button></div></div>}{error&&<p className="alert" role="alert">{error}</p>}
   <aside className="benny-tip"><img src="/monkey-guide.png" alt="Monkey guide"/>{fx?.kind==="correct"&&fx.coins>0&&<div className="guide-coins"><Coins size={22}/> +{fx.coins}</div>}<div className="stage-progress"><div>{[0,1,2].map(i=><span key={i} className={i<=game.level?"reached":""}>{i<game.level?<Check size={14}/>:i+1}</span>)}</div></div></aside></section>:null}

 </>}
 {securityOpen&&user&&<SecurityPanel initialSetup={initialMfaSetup} initialError={initialMfaError} onClose={()=>setSecurityOpen(false)}/>}
 {dialog==="settings"&&user&&<div className="modal-backdrop" onClick={()=>setDialog(null)}>
  <section className="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={event=>event.stopPropagation()}>
   <button className="modal-close" type="button" aria-label="Close settings" onClick={()=>setDialog(null)}><X size={22}/></button>
   <span className="card-sprout"><Settings2 aria-hidden="true"/></span>
   <h2 id="settings-title">Settings</h2>
   <ProfilePicture name={user.name} avatar={user.avatar} disabled={busy}/>
   <form className="settings-profile" onSubmit={saveProfileName}>
    <label htmlFor="settings-profile-name">Display name</label>
    <input id="settings-profile-name" autoFocus value={profileName} maxLength={60} required disabled={busy} onChange={event=>{setProfileName(event.currentTarget.value);setSettingsMessage(null)}}/>
    <button className="primary full" type="submit" disabled={busy||!profileName.trim()||profileName.trim()===user.name}>Save profile name</button>
    {settingsMessage&&<p className={settingsMessage.error?"alert":"settings-saved"} role={settingsMessage.error?"alert":"status"}>{settingsMessage.text}</p>}
   </form>
   <div className="settings-options">
    <div><span>Appearance</span><GameAppearancePicker/></div>
    <div><span>Theme</span><GameThemePicker/></div>
    <div><span>Game sounds</span><button type="button" className="secondary" aria-label="Game sounds" aria-pressed={soundOn} onClick={toggleSound}>{soundOn?<Volume2 size={16}/>:<VolumeX size={16}/>} {soundOn?"On":"Off"}</button></div>
   </div>
   <div className="settings-links">
    <Link className="secondary" href="/profile" aria-disabled={busy} onClick={event=>{if(busy)event.preventDefault()}}>View profile</Link>
    <button className="secondary" type="button" disabled={busy} onClick={()=>{setDialog(null);setInitialMfaSetup(null);setInitialMfaError("");setSecurityOpen(true)}}><LockKeyhole size={16}/> Account security</button>
   </div>
  </section>
 </div>}
 {dialog&&dialog!=="settings"&&<div className="modal-backdrop" onClick={()=>setDialog(null)}><section className={`modal ${dialog==="leaderboard"?"leaderboard-modal":""}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={e=>e.stopPropagation()}><button className="modal-close" autoFocus aria-label="Close dialog" onClick={()=>setDialog(null)}><X size={22}/></button><span className="card-sprout">{dialog==="rules"?<Leaf/>:<Trophy/>}</span><h2 id="dialog-title">{dialog==="rules"?"HOW TO PLAY":"LEADERBOARD"}</h2>{dialog==="rules"?<div className="rules"><p><b>Find the digit.</b> Solve the banana equation. Choose 0-9.</p><p><b>Beat the clock.</b> 45, 30 and 18 seconds per puzzle. Stage 3 ends after three wrong answers.</p><p><b>Collect coins.</b> 10 per correct answer. Stage bonuses: 25 / 50 / 75. Finish the game for 100 more.</p><p><b>Score.</b> Faster answers earn more points. Stages 2 and 3 add streak bonuses.</p></div>:<><div className="leaderboard-tabs" role="tablist" aria-label="Leaderboard ranking"><button role="tab" aria-selected={leaderSort==="scores"} onClick={()=>leaderboard("scores")}><Trophy size={16}/> Scores</button><button role="tab" aria-selected={leaderSort==="coins"} onClick={()=>leaderboard("coins")}><Coins size={17}/> Coins</button></div>{leaderLoading?<div className="leaderboard-loading" role="status"><span className="loading-spinner"/>Loading...</div>:leaderError?<div className="leaderboard-empty" role="alert">{leaderError}<button className="secondary" onClick={()=>leaderboard()}>Retry</button></div>:<><div className="leaderboard-labels"><span>#</span><span>PLAYER</span><span><Trophy size={12}/></span><span><Coins size={13}/></span></div><ol className="leaderboard">{leaders.map((player,i)=><li key={i} className={player.isYou?"is-you":""}><span className={`rank-badge rank-${i+1}`}>{i<3?<Trophy size={18}/>:i+1}{i<3&&<small>{i+1}</small>}</span><strong>{player.name}{player.isYou&&<small>YOU</small>}</strong><span className={leaderSort==="scores"?"rank-value active":"rank-value"}>{player.best.toLocaleString()}</span><span className={leaderSort==="coins"?"rank-value active":"rank-value"}>{player.coins.toLocaleString()}</span></li>)}</ol>{!leaders.length&&<p className="leaderboard-empty">No scores yet.</p>}{myRank&&!leaders.some(p=>p.isYou)&&<div className="your-rank"><span>#{myRank.rank}</span><strong>{myRank.name}<small>YOU</small></strong><span>{myRank.best.toLocaleString()}</span><span>{myRank.coins.toLocaleString()}</span></div>}</> }</>}<button className="primary full" onClick={()=>setDialog(null)}>Close <Check size={18}/></button></section></div>}
 </main>
}
