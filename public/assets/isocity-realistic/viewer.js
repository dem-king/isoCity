"use strict";(()=>{/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var Fi={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},Oi={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},Kh=0,nl=1,Jh=2;var il=1,ra=2,jn=3,ui=0,on=1,Ln=2,pi=0,ki=1,sl=2,rl=3,ol=4,jh=5,Pi=100,$h=101,Qh=102,kh=103,eu=104,tu=200,nu=201,iu=202,su=203,zo=204,Vo=205,ru=206,ou=207,au=208,cu=209,lu=210,hu=211,uu=212,fu=213,du=214,oa=0,aa=1,ca=2,es=3,la=4,ha=5,ua=6,fa=7,al=0,pu=1,mu=2,mi=0,gu=1,xu=2,_u=3,bu=4,yu=5,vu=6,Mu=7;var cl=300,cs=301,ls=302,da=303,pa=304,Kr=306,Xs=1e3,qn=1001,qs=1002,Jt=1003,ma=1004;var hs=1005;var Mn=1006,nr=1007;var $n=1008;var Hn=1009,ll=1010,hl=1011,ir=1012,ga=1013,Bi=1014,Gn=1015,sr=1016,xa=1017,_a=1018,rr=1020,ul=35902,fl=35899,dl=1021,pl=1022,un=1023,Ys=1026,or=1027,ba=1028,ya=1029,ml=1030,va=1031;var Ma=1033,Jr=33776,jr=33777,$r=33778,Qr=33779,Sa=35840,wa=35841,Ea=35842,Ta=35843,Aa=36196,Ra=37492,Ca=37496,Ia=37808,Pa=37809,Da=37810,La=37811,Ua=37812,Na=37813,Fa=37814,Oa=37815,Ba=37816,za=37817,Va=37818,Ha=37819,Ga=37820,Wa=37821,Xa=36492,qa=36494,Ya=36495,Za=36283,Ka=36284,Ja=36285,ja=36286;var ts=2300,Zs=2301,Bo=2302,Kc=2400,Jc=2401,jc=2402;var Su=3200,wu=3201;var gl=0,Eu=1,Wn="",sn="srgb",ns="srgb-linear",Rr="linear",ht="srgb";var Qi=7680;var $c=519,Tu=512,Au=513,Ru=514,xl=515,Cu=516,Iu=517,Pu=518,Du=519,Qc=35044,$a=35048;var _l="300 es",Bn=2e3,Cr=2001;var Yn=class{addEventListener(e,n){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(n)===-1&&i[e].push(n)}hasEventListener(e,n){let i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(n)!==-1}removeEventListener(e,n){let i=this._listeners;if(i===void 0)return;let s=i[e];if(s!==void 0){let r=s.indexOf(n);r!==-1&&s.splice(r,1)}}dispatchEvent(e){let n=this._listeners;if(n===void 0)return;let i=n[e.type];if(i!==void 0){e.target=this;let s=i.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}},Yt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Th=1234567,Tr=Math.PI/180,Ks=180/Math.PI;function ar(){let t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Yt[t&255]+Yt[t>>8&255]+Yt[t>>16&255]+Yt[t>>24&255]+"-"+Yt[e&255]+Yt[e>>8&255]+"-"+Yt[e>>16&15|64]+Yt[e>>24&255]+"-"+Yt[n&63|128]+Yt[n>>8&255]+"-"+Yt[n>>16&255]+Yt[n>>24&255]+Yt[i&255]+Yt[i>>8&255]+Yt[i>>16&255]+Yt[i>>24&255]).toLowerCase()}function $e(t,e,n){return Math.max(e,Math.min(n,t))}function bl(t,e){return(t%e+e)%e}function Jf(t,e,n,i,s){return i+(t-e)*(s-i)/(n-e)}function jf(t,e,n){return t!==e?(n-t)/(e-t):0}function Ar(t,e,n){return(1-n)*t+n*e}function $f(t,e,n,i){return Ar(t,e,1-Math.exp(-n*i))}function Qf(t,e=1){return e-Math.abs(bl(t,e*2)-e)}function kf(t,e,n){return t<=e?0:t>=n?1:(t=(t-e)/(n-e),t*t*(3-2*t))}function ed(t,e,n){return t<=e?0:t>=n?1:(t=(t-e)/(n-e),t*t*t*(t*(t*6-15)+10))}function td(t,e){return t+Math.floor(Math.random()*(e-t+1))}function nd(t,e){return t+Math.random()*(e-t)}function id(t){return t*(.5-Math.random())}function sd(t){t!==void 0&&(Th=t);let e=Th+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function rd(t){return t*Tr}function od(t){return t*Ks}function ad(t){return(t&t-1)===0&&t!==0}function cd(t){return Math.pow(2,Math.ceil(Math.log(t)/Math.LN2))}function ld(t){return Math.pow(2,Math.floor(Math.log(t)/Math.LN2))}function hd(t,e,n,i,s){let r=Math.cos,o=Math.sin,a=r(n/2),c=o(n/2),l=r((e+i)/2),u=o((e+i)/2),h=r((e-i)/2),f=o((e-i)/2),d=r((i-e)/2),g=o((i-e)/2);switch(s){case"XYX":t.set(a*u,c*h,c*f,a*l);break;case"YZY":t.set(c*f,a*u,c*h,a*l);break;case"ZXZ":t.set(c*h,c*f,a*u,a*l);break;case"XZX":t.set(a*u,c*g,c*d,a*l);break;case"YXY":t.set(c*d,a*u,c*g,a*l);break;case"ZYZ":t.set(c*g,c*d,a*u,a*l);break;default:console.warn("THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function Gs(t,e){switch(e.constructor){case Float32Array:return t;case Uint32Array:return t/4294967295;case Uint16Array:return t/65535;case Uint8Array:return t/255;case Int32Array:return Math.max(t/2147483647,-1);case Int16Array:return Math.max(t/32767,-1);case Int8Array:return Math.max(t/127,-1);default:throw new Error("Invalid component type.")}}function nn(t,e){switch(e.constructor){case Float32Array:return t;case Uint32Array:return Math.round(t*4294967295);case Uint16Array:return Math.round(t*65535);case Uint8Array:return Math.round(t*255);case Int32Array:return Math.round(t*2147483647);case Int16Array:return Math.round(t*32767);case Int8Array:return Math.round(t*127);default:throw new Error("Invalid component type.")}}var gi={DEG2RAD:Tr,RAD2DEG:Ks,generateUUID:ar,clamp:$e,euclideanModulo:bl,mapLinear:Jf,inverseLerp:jf,lerp:Ar,damp:$f,pingpong:Qf,smoothstep:kf,smootherstep:ed,randInt:td,randFloat:nd,randFloatSpread:id,seededRandom:sd,degToRad:rd,radToDeg:od,isPowerOfTwo:ad,ceilPowerOfTwo:cd,floorPowerOfTwo:ld,setQuaternionFromProperEuler:hd,normalize:nn,denormalize:Gs},Ve=class t{constructor(e=0,n=0){t.prototype.isVector2=!0,this.x=e,this.y=n}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,n){return this.x=e,this.y=n,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,n){switch(e){case 0:this.x=n;break;case 1:this.y=n;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,n){return this.x=e.x+n.x,this.y=e.y+n.y,this}addScaledVector(e,n){return this.x+=e.x*n,this.y+=e.y*n,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,n){return this.x=e.x-n.x,this.y=e.y-n.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let n=this.x,i=this.y,s=e.elements;return this.x=s[0]*n+s[3]*i+s[6],this.y=s[1]*n+s[4]*i+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,n){return this.x=$e(this.x,e.x,n.x),this.y=$e(this.y,e.y,n.y),this}clampScalar(e,n){return this.x=$e(this.x,e,n),this.y=$e(this.y,e,n),this}clampLength(e,n){let i=this.length();return this.divideScalar(i||1).multiplyScalar($e(i,e,n))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let n=Math.sqrt(this.lengthSq()*e.lengthSq());if(n===0)return Math.PI/2;let i=this.dot(e)/n;return Math.acos($e(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let n=this.x-e.x,i=this.y-e.y;return n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,n){return this.x+=(e.x-this.x)*n,this.y+=(e.y-this.y)*n,this}lerpVectors(e,n,i){return this.x=e.x+(n.x-e.x)*i,this.y=e.y+(n.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,n=0){return this.x=e[n],this.y=e[n+1],this}toArray(e=[],n=0){return e[n]=this.x,e[n+1]=this.y,e}fromBufferAttribute(e,n){return this.x=e.getX(n),this.y=e.getY(n),this}rotateAround(e,n){let i=Math.cos(n),s=Math.sin(n),r=this.x-e.x,o=this.y-e.y;return this.x=r*i-o*s+e.x,this.y=r*s+o*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},jt=class{constructor(e=0,n=0,i=0,s=1){this.isQuaternion=!0,this._x=e,this._y=n,this._z=i,this._w=s}static slerpFlat(e,n,i,s,r,o,a){let c=i[s+0],l=i[s+1],u=i[s+2],h=i[s+3],f=r[o+0],d=r[o+1],g=r[o+2],x=r[o+3];if(a===0){e[n+0]=c,e[n+1]=l,e[n+2]=u,e[n+3]=h;return}if(a===1){e[n+0]=f,e[n+1]=d,e[n+2]=g,e[n+3]=x;return}if(h!==x||c!==f||l!==d||u!==g){let p=1-a,m=c*f+l*d+u*g+h*x,S=m>=0?1:-1,w=1-m*m;if(w>Number.EPSILON){let E=Math.sqrt(w),T=Math.atan2(E,m*S);p=Math.sin(p*T)/E,a=Math.sin(a*T)/E}let _=a*S;if(c=c*p+f*_,l=l*p+d*_,u=u*p+g*_,h=h*p+x*_,p===1-a){let E=1/Math.sqrt(c*c+l*l+u*u+h*h);c*=E,l*=E,u*=E,h*=E}}e[n]=c,e[n+1]=l,e[n+2]=u,e[n+3]=h}static multiplyQuaternionsFlat(e,n,i,s,r,o){let a=i[s],c=i[s+1],l=i[s+2],u=i[s+3],h=r[o],f=r[o+1],d=r[o+2],g=r[o+3];return e[n]=a*g+u*h+c*d-l*f,e[n+1]=c*g+u*f+l*h-a*d,e[n+2]=l*g+u*d+a*f-c*h,e[n+3]=u*g-a*h-c*f-l*d,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,n,i,s){return this._x=e,this._y=n,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,n=!0){let i=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,c=Math.sin,l=a(i/2),u=a(s/2),h=a(r/2),f=c(i/2),d=c(s/2),g=c(r/2);switch(o){case"XYZ":this._x=f*u*h+l*d*g,this._y=l*d*h-f*u*g,this._z=l*u*g+f*d*h,this._w=l*u*h-f*d*g;break;case"YXZ":this._x=f*u*h+l*d*g,this._y=l*d*h-f*u*g,this._z=l*u*g-f*d*h,this._w=l*u*h+f*d*g;break;case"ZXY":this._x=f*u*h-l*d*g,this._y=l*d*h+f*u*g,this._z=l*u*g+f*d*h,this._w=l*u*h-f*d*g;break;case"ZYX":this._x=f*u*h-l*d*g,this._y=l*d*h+f*u*g,this._z=l*u*g-f*d*h,this._w=l*u*h+f*d*g;break;case"YZX":this._x=f*u*h+l*d*g,this._y=l*d*h+f*u*g,this._z=l*u*g-f*d*h,this._w=l*u*h-f*d*g;break;case"XZY":this._x=f*u*h-l*d*g,this._y=l*d*h-f*u*g,this._z=l*u*g+f*d*h,this._w=l*u*h+f*d*g;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+o)}return n===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,n){let i=n/2,s=Math.sin(i);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let n=e.elements,i=n[0],s=n[4],r=n[8],o=n[1],a=n[5],c=n[9],l=n[2],u=n[6],h=n[10],f=i+a+h;if(f>0){let d=.5/Math.sqrt(f+1);this._w=.25/d,this._x=(u-c)*d,this._y=(r-l)*d,this._z=(o-s)*d}else if(i>a&&i>h){let d=2*Math.sqrt(1+i-a-h);this._w=(u-c)/d,this._x=.25*d,this._y=(s+o)/d,this._z=(r+l)/d}else if(a>h){let d=2*Math.sqrt(1+a-i-h);this._w=(r-l)/d,this._x=(s+o)/d,this._y=.25*d,this._z=(c+u)/d}else{let d=2*Math.sqrt(1+h-i-a);this._w=(o-s)/d,this._x=(r+l)/d,this._y=(c+u)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(e,n){let i=e.dot(n)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*n.z-e.z*n.y,this._y=e.z*n.x-e.x*n.z,this._z=e.x*n.y-e.y*n.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs($e(this.dot(e),-1,1)))}rotateTowards(e,n){let i=this.angleTo(e);if(i===0)return this;let s=Math.min(1,n/i);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,n){let i=e._x,s=e._y,r=e._z,o=e._w,a=n._x,c=n._y,l=n._z,u=n._w;return this._x=i*u+o*a+s*l-r*c,this._y=s*u+o*c+r*a-i*l,this._z=r*u+o*l+i*c-s*a,this._w=o*u-i*a-s*c-r*l,this._onChangeCallback(),this}slerp(e,n){if(n===0)return this;if(n===1)return this.copy(e);let i=this._x,s=this._y,r=this._z,o=this._w,a=o*e._w+i*e._x+s*e._y+r*e._z;if(a<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,a=-a):this.copy(e),a>=1)return this._w=o,this._x=i,this._y=s,this._z=r,this;let c=1-a*a;if(c<=Number.EPSILON){let d=1-n;return this._w=d*o+n*this._w,this._x=d*i+n*this._x,this._y=d*s+n*this._y,this._z=d*r+n*this._z,this.normalize(),this}let l=Math.sqrt(c),u=Math.atan2(l,a),h=Math.sin((1-n)*u)/l,f=Math.sin(n*u)/l;return this._w=o*h+this._w*f,this._x=i*h+this._x*f,this._y=s*h+this._y*f,this._z=r*h+this._z*f,this._onChangeCallback(),this}slerpQuaternions(e,n,i){return this.copy(e).slerp(n,i)}random(){let e=2*Math.PI*Math.random(),n=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(n),r*Math.cos(n))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,n=0){return this._x=e[n],this._y=e[n+1],this._z=e[n+2],this._w=e[n+3],this._onChangeCallback(),this}toArray(e=[],n=0){return e[n]=this._x,e[n+1]=this._y,e[n+2]=this._z,e[n+3]=this._w,e}fromBufferAttribute(e,n){return this._x=e.getX(n),this._y=e.getY(n),this._z=e.getZ(n),this._w=e.getW(n),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},U=class t{constructor(e=0,n=0,i=0){t.prototype.isVector3=!0,this.x=e,this.y=n,this.z=i}set(e,n,i){return i===void 0&&(i=this.z),this.x=e,this.y=n,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,n){switch(e){case 0:this.x=n;break;case 1:this.y=n;break;case 2:this.z=n;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,n){return this.x=e.x+n.x,this.y=e.y+n.y,this.z=e.z+n.z,this}addScaledVector(e,n){return this.x+=e.x*n,this.y+=e.y*n,this.z+=e.z*n,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,n){return this.x=e.x-n.x,this.y=e.y-n.y,this.z=e.z-n.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,n){return this.x=e.x*n.x,this.y=e.y*n.y,this.z=e.z*n.z,this}applyEuler(e){return this.applyQuaternion(Ah.setFromEuler(e))}applyAxisAngle(e,n){return this.applyQuaternion(Ah.setFromAxisAngle(e,n))}applyMatrix3(e){let n=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*n+r[3]*i+r[6]*s,this.y=r[1]*n+r[4]*i+r[7]*s,this.z=r[2]*n+r[5]*i+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let n=this.x,i=this.y,s=this.z,r=e.elements,o=1/(r[3]*n+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*n+r[4]*i+r[8]*s+r[12])*o,this.y=(r[1]*n+r[5]*i+r[9]*s+r[13])*o,this.z=(r[2]*n+r[6]*i+r[10]*s+r[14])*o,this}applyQuaternion(e){let n=this.x,i=this.y,s=this.z,r=e.x,o=e.y,a=e.z,c=e.w,l=2*(o*s-a*i),u=2*(a*n-r*s),h=2*(r*i-o*n);return this.x=n+c*l+o*h-a*u,this.y=i+c*u+a*l-r*h,this.z=s+c*h+r*u-o*l,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let n=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*n+r[4]*i+r[8]*s,this.y=r[1]*n+r[5]*i+r[9]*s,this.z=r[2]*n+r[6]*i+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,n){return this.x=$e(this.x,e.x,n.x),this.y=$e(this.y,e.y,n.y),this.z=$e(this.z,e.z,n.z),this}clampScalar(e,n){return this.x=$e(this.x,e,n),this.y=$e(this.y,e,n),this.z=$e(this.z,e,n),this}clampLength(e,n){let i=this.length();return this.divideScalar(i||1).multiplyScalar($e(i,e,n))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,n){return this.x+=(e.x-this.x)*n,this.y+=(e.y-this.y)*n,this.z+=(e.z-this.z)*n,this}lerpVectors(e,n,i){return this.x=e.x+(n.x-e.x)*i,this.y=e.y+(n.y-e.y)*i,this.z=e.z+(n.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,n){let i=e.x,s=e.y,r=e.z,o=n.x,a=n.y,c=n.z;return this.x=s*c-r*a,this.y=r*o-i*c,this.z=i*a-s*o,this}projectOnVector(e){let n=e.lengthSq();if(n===0)return this.set(0,0,0);let i=e.dot(this)/n;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Tc.copy(this).projectOnVector(e),this.sub(Tc)}reflect(e){return this.sub(Tc.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let n=Math.sqrt(this.lengthSq()*e.lengthSq());if(n===0)return Math.PI/2;let i=this.dot(e)/n;return Math.acos($e(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let n=this.x-e.x,i=this.y-e.y,s=this.z-e.z;return n*n+i*i+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,n,i){let s=Math.sin(n)*e;return this.x=s*Math.sin(i),this.y=Math.cos(n)*e,this.z=s*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,n,i){return this.x=e*Math.sin(n),this.y=i,this.z=e*Math.cos(n),this}setFromMatrixPosition(e){let n=e.elements;return this.x=n[12],this.y=n[13],this.z=n[14],this}setFromMatrixScale(e){let n=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=n,this.y=i,this.z=s,this}setFromMatrixColumn(e,n){return this.fromArray(e.elements,n*4)}setFromMatrix3Column(e,n){return this.fromArray(e.elements,n*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,n=0){return this.x=e[n],this.y=e[n+1],this.z=e[n+2],this}toArray(e=[],n=0){return e[n]=this.x,e[n+1]=this.y,e[n+2]=this.z,e}fromBufferAttribute(e,n){return this.x=e.getX(n),this.y=e.getY(n),this.z=e.getZ(n),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,n=Math.random()*2-1,i=Math.sqrt(1-n*n);return this.x=i*Math.cos(e),this.y=n,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Tc=new U,Ah=new jt,qe=class t{constructor(e,n,i,s,r,o,a,c,l){t.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,n,i,s,r,o,a,c,l)}set(e,n,i,s,r,o,a,c,l){let u=this.elements;return u[0]=e,u[1]=s,u[2]=a,u[3]=n,u[4]=r,u[5]=c,u[6]=i,u[7]=o,u[8]=l,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let n=this.elements,i=e.elements;return n[0]=i[0],n[1]=i[1],n[2]=i[2],n[3]=i[3],n[4]=i[4],n[5]=i[5],n[6]=i[6],n[7]=i[7],n[8]=i[8],this}extractBasis(e,n,i){return e.setFromMatrix3Column(this,0),n.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let n=e.elements;return this.set(n[0],n[4],n[8],n[1],n[5],n[9],n[2],n[6],n[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,n){let i=e.elements,s=n.elements,r=this.elements,o=i[0],a=i[3],c=i[6],l=i[1],u=i[4],h=i[7],f=i[2],d=i[5],g=i[8],x=s[0],p=s[3],m=s[6],S=s[1],w=s[4],_=s[7],E=s[2],T=s[5],R=s[8];return r[0]=o*x+a*S+c*E,r[3]=o*p+a*w+c*T,r[6]=o*m+a*_+c*R,r[1]=l*x+u*S+h*E,r[4]=l*p+u*w+h*T,r[7]=l*m+u*_+h*R,r[2]=f*x+d*S+g*E,r[5]=f*p+d*w+g*T,r[8]=f*m+d*_+g*R,this}multiplyScalar(e){let n=this.elements;return n[0]*=e,n[3]*=e,n[6]*=e,n[1]*=e,n[4]*=e,n[7]*=e,n[2]*=e,n[5]*=e,n[8]*=e,this}determinant(){let e=this.elements,n=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],u=e[8];return n*o*u-n*a*l-i*r*u+i*a*c+s*r*l-s*o*c}invert(){let e=this.elements,n=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],u=e[8],h=u*o-a*l,f=a*c-u*r,d=l*r-o*c,g=n*h+i*f+s*d;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return e[0]=h*x,e[1]=(s*l-u*i)*x,e[2]=(a*i-s*o)*x,e[3]=f*x,e[4]=(u*n-s*c)*x,e[5]=(s*r-a*n)*x,e[6]=d*x,e[7]=(i*c-l*n)*x,e[8]=(o*n-i*r)*x,this}transpose(){let e,n=this.elements;return e=n[1],n[1]=n[3],n[3]=e,e=n[2],n[2]=n[6],n[6]=e,e=n[5],n[5]=n[7],n[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let n=this.elements;return e[0]=n[0],e[1]=n[3],e[2]=n[6],e[3]=n[1],e[4]=n[4],e[5]=n[7],e[6]=n[2],e[7]=n[5],e[8]=n[8],this}setUvTransform(e,n,i,s,r,o,a){let c=Math.cos(r),l=Math.sin(r);return this.set(i*c,i*l,-i*(c*o+l*a)+o+e,-s*l,s*c,-s*(-l*o+c*a)+a+n,0,0,1),this}scale(e,n){return this.premultiply(Ac.makeScale(e,n)),this}rotate(e){return this.premultiply(Ac.makeRotation(-e)),this}translate(e,n){return this.premultiply(Ac.makeTranslation(e,n)),this}makeTranslation(e,n){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,n,0,0,1),this}makeRotation(e){let n=Math.cos(e),i=Math.sin(e);return this.set(n,-i,0,i,n,0,0,0,1),this}makeScale(e,n){return this.set(e,0,0,0,n,0,0,0,1),this}equals(e){let n=this.elements,i=e.elements;for(let s=0;s<9;s++)if(n[s]!==i[s])return!1;return!0}fromArray(e,n=0){for(let i=0;i<9;i++)this.elements[i]=e[i+n];return this}toArray(e=[],n=0){let i=this.elements;return e[n]=i[0],e[n+1]=i[1],e[n+2]=i[2],e[n+3]=i[3],e[n+4]=i[4],e[n+5]=i[5],e[n+6]=i[6],e[n+7]=i[7],e[n+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Ac=new qe;function yl(t){for(let e=t.length-1;e>=0;--e)if(t[e]>=65535)return!0;return!1}function Ir(t){return document.createElementNS("http://www.w3.org/1999/xhtml",t)}function Lu(){let t=Ir("canvas");return t.style.display="block",t}var Rh={};function Js(t){t in Rh||(Rh[t]=!0,console.warn(t))}function Uu(t,e,n){return new Promise(function(i,s){function r(){switch(t.clientWaitSync(e,t.SYNC_FLUSH_COMMANDS_BIT,0)){case t.WAIT_FAILED:s();break;case t.TIMEOUT_EXPIRED:setTimeout(r,n);break;default:i()}}setTimeout(r,n)})}var Ch=new qe().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Ih=new qe().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function ud(){let t={enabled:!0,workingColorSpace:ns,spaces:{},convert:function(s,r,o){return this.enabled===!1||r===o||!r||!o||(this.spaces[r].transfer===ht&&(s.r=hi(s.r),s.g=hi(s.g),s.b=hi(s.b)),this.spaces[r].primaries!==this.spaces[o].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[o].fromXYZ)),this.spaces[o].transfer===ht&&(s.r=Ws(s.r),s.g=Ws(s.g),s.b=Ws(s.b))),s},workingToColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},colorSpaceToWorking:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===Wn?Rr:this.spaces[s].transfer},getToneMappingMode:function(s){return this.spaces[s].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,o){return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[o].fromXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(s,r){return Js("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),t.workingToColorSpace(s,r)},toWorkingColorSpace:function(s,r){return Js("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),t.colorSpaceToWorking(s,r)}},e=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],i=[.3127,.329];return t.define({[ns]:{primaries:e,whitePoint:i,transfer:Rr,toXYZ:Ch,fromXYZ:Ih,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:sn},outputColorSpaceConfig:{drawingBufferColorSpace:sn}},[sn]:{primaries:e,whitePoint:i,transfer:ht,toXYZ:Ch,fromXYZ:Ih,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:sn}}}),t}var st=ud();function hi(t){return t<.04045?t*.0773993808:Math.pow(t*.9478672986+.0521327014,2.4)}function Ws(t){return t<.0031308?t*12.92:1.055*Math.pow(t,.41666)-.055}var Cs,js=class{static getDataURL(e,n="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{Cs===void 0&&(Cs=Ir("canvas")),Cs.width=e.width,Cs.height=e.height;let s=Cs.getContext("2d");e instanceof ImageData?s.putImageData(e,0,0):s.drawImage(e,0,0,e.width,e.height),i=Cs}return i.toDataURL(n)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let n=Ir("canvas");n.width=e.width,n.height=e.height;let i=n.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let s=i.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=hi(r[o]/255)*255;return i.putImageData(s,0,0),n}else if(e.data){let n=e.data.slice(0);for(let i=0;i<n.length;i++)n instanceof Uint8Array||n instanceof Uint8ClampedArray?n[i]=Math.floor(hi(n[i]/255)*255):n[i]=hi(n[i]);return{data:n,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},fd=0,Di=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:fd++}),this.uuid=ar(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let n=this.data;return typeof HTMLVideoElement<"u"&&n instanceof HTMLVideoElement?e.set(n.videoWidth,n.videoHeight,0):n instanceof VideoFrame?e.set(n.displayHeight,n.displayWidth,0):n!==null?e.set(n.width,n.height,n.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let n=e===void 0||typeof e=="string";if(!n&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(Rc(s[o].image)):r.push(Rc(s[o]))}else r=Rc(s);i.url=r}return n||(e.images[this.uuid]=i),i}};function Rc(t){return typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap?js.getDataURL(t):t.data?{data:Array.from(t.data),width:t.width,height:t.height,type:t.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var dd=0,Cc=new U,rn=class t extends Yn{constructor(e=t.DEFAULT_IMAGE,n=t.DEFAULT_MAPPING,i=qn,s=qn,r=Mn,o=$n,a=un,c=Hn,l=t.DEFAULT_ANISOTROPY,u=Wn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:dd++}),this.uuid=ar(),this.name="",this.source=new Di(e),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=l,this.format=a,this.internalFormat=null,this.type=c,this.offset=new Ve(0,0),this.repeat=new Ve(1,1),this.center=new Ve(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new qe,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(Cc).x}get height(){return this.source.getSize(Cc).y}get depth(){return this.source.getSize(Cc).z}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,n){this.updateRanges.push({start:e,count:n})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let n in e){let i=e[n];if(i===void 0){console.warn(`THREE.Texture.setValues(): parameter '${n}' has value of undefined.`);continue}let s=this[n];if(s===void 0){console.warn(`THREE.Texture.setValues(): property '${n}' does not exist.`);continue}s&&i&&s.isVector2&&i.isVector2||s&&i&&s.isVector3&&i.isVector3||s&&i&&s.isMatrix3&&i.isMatrix3?s.copy(i):this[n]=i}}toJSON(e){let n=e===void 0||typeof e=="string";if(!n&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),n||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==cl)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Xs:e.x=e.x-Math.floor(e.x);break;case qn:e.x=e.x<0?0:1;break;case qs:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Xs:e.y=e.y-Math.floor(e.y);break;case qn:e.y=e.y<0?0:1;break;case qs:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};rn.DEFAULT_IMAGE=null;rn.DEFAULT_MAPPING=cl;rn.DEFAULT_ANISOTROPY=1;var At=class t{constructor(e=0,n=0,i=0,s=1){t.prototype.isVector4=!0,this.x=e,this.y=n,this.z=i,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,n,i,s){return this.x=e,this.y=n,this.z=i,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,n){switch(e){case 0:this.x=n;break;case 1:this.y=n;break;case 2:this.z=n;break;case 3:this.w=n;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,n){return this.x=e.x+n.x,this.y=e.y+n.y,this.z=e.z+n.z,this.w=e.w+n.w,this}addScaledVector(e,n){return this.x+=e.x*n,this.y+=e.y*n,this.z+=e.z*n,this.w+=e.w*n,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,n){return this.x=e.x-n.x,this.y=e.y-n.y,this.z=e.z-n.z,this.w=e.w-n.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let n=this.x,i=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*n+o[4]*i+o[8]*s+o[12]*r,this.y=o[1]*n+o[5]*i+o[9]*s+o[13]*r,this.z=o[2]*n+o[6]*i+o[10]*s+o[14]*r,this.w=o[3]*n+o[7]*i+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let n=Math.sqrt(1-e.w*e.w);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let n,i,s,r,c=e.elements,l=c[0],u=c[4],h=c[8],f=c[1],d=c[5],g=c[9],x=c[2],p=c[6],m=c[10];if(Math.abs(u-f)<.01&&Math.abs(h-x)<.01&&Math.abs(g-p)<.01){if(Math.abs(u+f)<.1&&Math.abs(h+x)<.1&&Math.abs(g+p)<.1&&Math.abs(l+d+m-3)<.1)return this.set(1,0,0,0),this;n=Math.PI;let w=(l+1)/2,_=(d+1)/2,E=(m+1)/2,T=(u+f)/4,R=(h+x)/4,I=(g+p)/4;return w>_&&w>E?w<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(w),s=T/i,r=R/i):_>E?_<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(_),i=T/s,r=I/s):E<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(E),i=R/r,s=I/r),this.set(i,s,r,n),this}let S=Math.sqrt((p-g)*(p-g)+(h-x)*(h-x)+(f-u)*(f-u));return Math.abs(S)<.001&&(S=1),this.x=(p-g)/S,this.y=(h-x)/S,this.z=(f-u)/S,this.w=Math.acos((l+d+m-1)/2),this}setFromMatrixPosition(e){let n=e.elements;return this.x=n[12],this.y=n[13],this.z=n[14],this.w=n[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,n){return this.x=$e(this.x,e.x,n.x),this.y=$e(this.y,e.y,n.y),this.z=$e(this.z,e.z,n.z),this.w=$e(this.w,e.w,n.w),this}clampScalar(e,n){return this.x=$e(this.x,e,n),this.y=$e(this.y,e,n),this.z=$e(this.z,e,n),this.w=$e(this.w,e,n),this}clampLength(e,n){let i=this.length();return this.divideScalar(i||1).multiplyScalar($e(i,e,n))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,n){return this.x+=(e.x-this.x)*n,this.y+=(e.y-this.y)*n,this.z+=(e.z-this.z)*n,this.w+=(e.w-this.w)*n,this}lerpVectors(e,n,i){return this.x=e.x+(n.x-e.x)*i,this.y=e.y+(n.y-e.y)*i,this.z=e.z+(n.z-e.z)*i,this.w=e.w+(n.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,n=0){return this.x=e[n],this.y=e[n+1],this.z=e[n+2],this.w=e[n+3],this}toArray(e=[],n=0){return e[n]=this.x,e[n+1]=this.y,e[n+2]=this.z,e[n+3]=this.w,e}fromBufferAttribute(e,n){return this.x=e.getX(n),this.y=e.getY(n),this.z=e.getZ(n),this.w=e.getW(n),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Ho=class extends Yn{constructor(e=1,n=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Mn,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},i),this.isRenderTarget=!0,this.width=e,this.height=n,this.depth=i.depth,this.scissor=new At(0,0,e,n),this.scissorTest=!1,this.viewport=new At(0,0,e,n);let s={width:e,height:n,depth:i.depth},r=new rn(s);this.textures=[];let o=i.count;for(let a=0;a<o;a++)this.textures[a]=r.clone(),this.textures[a].isRenderTargetTexture=!0,this.textures[a].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview}_setTextureOptions(e={}){let n={minFilter:Mn,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(n.mapping=e.mapping),e.wrapS!==void 0&&(n.wrapS=e.wrapS),e.wrapT!==void 0&&(n.wrapT=e.wrapT),e.wrapR!==void 0&&(n.wrapR=e.wrapR),e.magFilter!==void 0&&(n.magFilter=e.magFilter),e.minFilter!==void 0&&(n.minFilter=e.minFilter),e.format!==void 0&&(n.format=e.format),e.type!==void 0&&(n.type=e.type),e.anisotropy!==void 0&&(n.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(n.colorSpace=e.colorSpace),e.flipY!==void 0&&(n.flipY=e.flipY),e.generateMipmaps!==void 0&&(n.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(n.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(n)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,n,i=1){if(this.width!==e||this.height!==n||this.depth!==i){this.width=e,this.height=n,this.depth=i;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=n,this.textures[s].image.depth=i,this.textures[s].isArrayTexture=this.textures[s].image.depth>1;this.dispose()}this.viewport.set(0,0,e,n),this.scissor.set(0,0,e,n)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let n=0,i=e.textures.length;n<i;n++){this.textures[n]=e.textures[n].clone(),this.textures[n].isRenderTargetTexture=!0,this.textures[n].renderTarget=this;let s=Object.assign({},e.textures[n].image);this.textures[n].source=new Di(s)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},Zn=class extends Ho{constructor(e=1,n=1,i={}){super(e,n,i),this.isWebGLRenderTarget=!0}},Pr=class extends rn{constructor(e=null,n=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:n,height:i,depth:s},this.magFilter=Jt,this.minFilter=Jt,this.wrapR=qn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var Go=class extends rn{constructor(e=null,n=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:n,height:i,depth:s},this.magFilter=Jt,this.minFilter=Jt,this.wrapR=qn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Kn=class{constructor(e=new U(1/0,1/0,1/0),n=new U(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=n}set(e,n){return this.min.copy(e),this.max.copy(n),this}setFromArray(e){this.makeEmpty();for(let n=0,i=e.length;n<i;n+=3)this.expandByPoint(Nn.fromArray(e,n));return this}setFromBufferAttribute(e){this.makeEmpty();for(let n=0,i=e.count;n<i;n++)this.expandByPoint(Nn.fromBufferAttribute(e,n));return this}setFromPoints(e){this.makeEmpty();for(let n=0,i=e.length;n<i;n++)this.expandByPoint(e[n]);return this}setFromCenterAndSize(e,n){let i=Nn.copy(n).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,n=!1){return this.makeEmpty(),this.expandByObject(e,n)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,n=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let r=i.getAttribute("position");if(n===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Nn):Nn.fromBufferAttribute(r,o),Nn.applyMatrix4(e.matrixWorld),this.expandByPoint(Nn);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),bo.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),bo.copy(i.boundingBox)),bo.applyMatrix4(e.matrixWorld),this.union(bo)}let s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],n);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,n){return n.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Nn),Nn.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let n,i;return e.normal.x>0?(n=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(n=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(n+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(n+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(n+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(n+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),n<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(yr),yo.subVectors(this.max,yr),Is.subVectors(e.a,yr),Ps.subVectors(e.b,yr),Ds.subVectors(e.c,yr),wi.subVectors(Ps,Is),Ei.subVectors(Ds,Ps),Ki.subVectors(Is,Ds);let n=[0,-wi.z,wi.y,0,-Ei.z,Ei.y,0,-Ki.z,Ki.y,wi.z,0,-wi.x,Ei.z,0,-Ei.x,Ki.z,0,-Ki.x,-wi.y,wi.x,0,-Ei.y,Ei.x,0,-Ki.y,Ki.x,0];return!Ic(n,Is,Ps,Ds,yo)||(n=[1,0,0,0,1,0,0,0,1],!Ic(n,Is,Ps,Ds,yo))?!1:(vo.crossVectors(wi,Ei),n=[vo.x,vo.y,vo.z],Ic(n,Is,Ps,Ds,yo))}clampPoint(e,n){return n.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Nn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Nn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(si[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),si[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),si[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),si[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),si[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),si[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),si[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),si[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(si),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},si=[new U,new U,new U,new U,new U,new U,new U,new U],Nn=new U,bo=new Kn,Is=new U,Ps=new U,Ds=new U,wi=new U,Ei=new U,Ki=new U,yr=new U,yo=new U,vo=new U,Ji=new U;function Ic(t,e,n,i,s){for(let r=0,o=t.length-3;r<=o;r+=3){Ji.fromArray(t,r);let a=s.x*Math.abs(Ji.x)+s.y*Math.abs(Ji.y)+s.z*Math.abs(Ji.z),c=e.dot(Ji),l=n.dot(Ji),u=i.dot(Ji);if(Math.max(-Math.max(c,l,u),Math.min(c,l,u))>a)return!1}return!0}var pd=new Kn,vr=new U,Pc=new U,Li=class{constructor(e=new U,n=-1){this.isSphere=!0,this.center=e,this.radius=n}set(e,n){return this.center.copy(e),this.radius=n,this}setFromPoints(e,n){let i=this.center;n!==void 0?i.copy(n):pd.setFromPoints(e).getCenter(i);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,i.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let n=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=n*n}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,n){let i=this.center.distanceToSquared(e);return n.copy(e),i>this.radius*this.radius&&(n.sub(this.center).normalize(),n.multiplyScalar(this.radius).add(this.center)),n}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;vr.subVectors(e,this.center);let n=vr.lengthSq();if(n>this.radius*this.radius){let i=Math.sqrt(n),s=(i-this.radius)*.5;this.center.addScaledVector(vr,s/i),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Pc.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(vr.copy(e.center).add(Pc)),this.expandByPoint(vr.copy(e.center).sub(Pc))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},ri=new U,Dc=new U,Mo=new U,Ti=new U,Lc=new U,So=new U,Uc=new U,$s=class{constructor(e=new U,n=new U(0,0,-1)){this.origin=e,this.direction=n}set(e,n){return this.origin.copy(e),this.direction.copy(n),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,n){return n.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ri)),this}closestPointToPoint(e,n){n.subVectors(e,this.origin);let i=n.dot(this.direction);return i<0?n.copy(this.origin):n.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let n=ri.subVectors(e,this.origin).dot(this.direction);return n<0?this.origin.distanceToSquared(e):(ri.copy(this.origin).addScaledVector(this.direction,n),ri.distanceToSquared(e))}distanceSqToSegment(e,n,i,s){Dc.copy(e).add(n).multiplyScalar(.5),Mo.copy(n).sub(e).normalize(),Ti.copy(this.origin).sub(Dc);let r=e.distanceTo(n)*.5,o=-this.direction.dot(Mo),a=Ti.dot(this.direction),c=-Ti.dot(Mo),l=Ti.lengthSq(),u=Math.abs(1-o*o),h,f,d,g;if(u>0)if(h=o*c-a,f=o*a-c,g=r*u,h>=0)if(f>=-g)if(f<=g){let x=1/u;h*=x,f*=x,d=h*(h+o*f+2*a)+f*(o*h+f+2*c)+l}else f=r,h=Math.max(0,-(o*f+a)),d=-h*h+f*(f+2*c)+l;else f=-r,h=Math.max(0,-(o*f+a)),d=-h*h+f*(f+2*c)+l;else f<=-g?(h=Math.max(0,-(-o*r+a)),f=h>0?-r:Math.min(Math.max(-r,-c),r),d=-h*h+f*(f+2*c)+l):f<=g?(h=0,f=Math.min(Math.max(-r,-c),r),d=f*(f+2*c)+l):(h=Math.max(0,-(o*r+a)),f=h>0?r:Math.min(Math.max(-r,-c),r),d=-h*h+f*(f+2*c)+l);else f=o>0?-r:r,h=Math.max(0,-(o*f+a)),d=-h*h+f*(f+2*c)+l;return i&&i.copy(this.origin).addScaledVector(this.direction,h),s&&s.copy(Dc).addScaledVector(Mo,f),d}intersectSphere(e,n){ri.subVectors(e.center,this.origin);let i=ri.dot(this.direction),s=ri.dot(ri)-i*i,r=e.radius*e.radius;if(s>r)return null;let o=Math.sqrt(r-s),a=i-o,c=i+o;return c<0?null:a<0?this.at(c,n):this.at(a,n)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let n=e.normal.dot(this.direction);if(n===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/n;return i>=0?i:null}intersectPlane(e,n){let i=this.distanceToPlane(e);return i===null?null:this.at(i,n)}intersectsPlane(e){let n=e.distanceToPoint(this.origin);return n===0||e.normal.dot(this.direction)*n<0}intersectBox(e,n){let i,s,r,o,a,c,l=1/this.direction.x,u=1/this.direction.y,h=1/this.direction.z,f=this.origin;return l>=0?(i=(e.min.x-f.x)*l,s=(e.max.x-f.x)*l):(i=(e.max.x-f.x)*l,s=(e.min.x-f.x)*l),u>=0?(r=(e.min.y-f.y)*u,o=(e.max.y-f.y)*u):(r=(e.max.y-f.y)*u,o=(e.min.y-f.y)*u),i>o||r>s||((r>i||isNaN(i))&&(i=r),(o<s||isNaN(s))&&(s=o),h>=0?(a=(e.min.z-f.z)*h,c=(e.max.z-f.z)*h):(a=(e.max.z-f.z)*h,c=(e.min.z-f.z)*h),i>c||a>s)||((a>i||i!==i)&&(i=a),(c<s||s!==s)&&(s=c),s<0)?null:this.at(i>=0?i:s,n)}intersectsBox(e){return this.intersectBox(e,ri)!==null}intersectTriangle(e,n,i,s,r){Lc.subVectors(n,e),So.subVectors(i,e),Uc.crossVectors(Lc,So);let o=this.direction.dot(Uc),a;if(o>0){if(s)return null;a=1}else if(o<0)a=-1,o=-o;else return null;Ti.subVectors(this.origin,e);let c=a*this.direction.dot(So.crossVectors(Ti,So));if(c<0)return null;let l=a*this.direction.dot(Lc.cross(Ti));if(l<0||c+l>o)return null;let u=-a*Ti.dot(Uc);return u<0?null:this.at(u/o,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},ot=class t{constructor(e,n,i,s,r,o,a,c,l,u,h,f,d,g,x,p){t.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,n,i,s,r,o,a,c,l,u,h,f,d,g,x,p)}set(e,n,i,s,r,o,a,c,l,u,h,f,d,g,x,p){let m=this.elements;return m[0]=e,m[4]=n,m[8]=i,m[12]=s,m[1]=r,m[5]=o,m[9]=a,m[13]=c,m[2]=l,m[6]=u,m[10]=h,m[14]=f,m[3]=d,m[7]=g,m[11]=x,m[15]=p,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new t().fromArray(this.elements)}copy(e){let n=this.elements,i=e.elements;return n[0]=i[0],n[1]=i[1],n[2]=i[2],n[3]=i[3],n[4]=i[4],n[5]=i[5],n[6]=i[6],n[7]=i[7],n[8]=i[8],n[9]=i[9],n[10]=i[10],n[11]=i[11],n[12]=i[12],n[13]=i[13],n[14]=i[14],n[15]=i[15],this}copyPosition(e){let n=this.elements,i=e.elements;return n[12]=i[12],n[13]=i[13],n[14]=i[14],this}setFromMatrix3(e){let n=e.elements;return this.set(n[0],n[3],n[6],0,n[1],n[4],n[7],0,n[2],n[5],n[8],0,0,0,0,1),this}extractBasis(e,n,i){return e.setFromMatrixColumn(this,0),n.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(e,n,i){return this.set(e.x,n.x,i.x,0,e.y,n.y,i.y,0,e.z,n.z,i.z,0,0,0,0,1),this}extractRotation(e){let n=this.elements,i=e.elements,s=1/Ls.setFromMatrixColumn(e,0).length(),r=1/Ls.setFromMatrixColumn(e,1).length(),o=1/Ls.setFromMatrixColumn(e,2).length();return n[0]=i[0]*s,n[1]=i[1]*s,n[2]=i[2]*s,n[3]=0,n[4]=i[4]*r,n[5]=i[5]*r,n[6]=i[6]*r,n[7]=0,n[8]=i[8]*o,n[9]=i[9]*o,n[10]=i[10]*o,n[11]=0,n[12]=0,n[13]=0,n[14]=0,n[15]=1,this}makeRotationFromEuler(e){let n=this.elements,i=e.x,s=e.y,r=e.z,o=Math.cos(i),a=Math.sin(i),c=Math.cos(s),l=Math.sin(s),u=Math.cos(r),h=Math.sin(r);if(e.order==="XYZ"){let f=o*u,d=o*h,g=a*u,x=a*h;n[0]=c*u,n[4]=-c*h,n[8]=l,n[1]=d+g*l,n[5]=f-x*l,n[9]=-a*c,n[2]=x-f*l,n[6]=g+d*l,n[10]=o*c}else if(e.order==="YXZ"){let f=c*u,d=c*h,g=l*u,x=l*h;n[0]=f+x*a,n[4]=g*a-d,n[8]=o*l,n[1]=o*h,n[5]=o*u,n[9]=-a,n[2]=d*a-g,n[6]=x+f*a,n[10]=o*c}else if(e.order==="ZXY"){let f=c*u,d=c*h,g=l*u,x=l*h;n[0]=f-x*a,n[4]=-o*h,n[8]=g+d*a,n[1]=d+g*a,n[5]=o*u,n[9]=x-f*a,n[2]=-o*l,n[6]=a,n[10]=o*c}else if(e.order==="ZYX"){let f=o*u,d=o*h,g=a*u,x=a*h;n[0]=c*u,n[4]=g*l-d,n[8]=f*l+x,n[1]=c*h,n[5]=x*l+f,n[9]=d*l-g,n[2]=-l,n[6]=a*c,n[10]=o*c}else if(e.order==="YZX"){let f=o*c,d=o*l,g=a*c,x=a*l;n[0]=c*u,n[4]=x-f*h,n[8]=g*h+d,n[1]=h,n[5]=o*u,n[9]=-a*u,n[2]=-l*u,n[6]=d*h+g,n[10]=f-x*h}else if(e.order==="XZY"){let f=o*c,d=o*l,g=a*c,x=a*l;n[0]=c*u,n[4]=-h,n[8]=l*u,n[1]=f*h+x,n[5]=o*u,n[9]=d*h-g,n[2]=g*h-d,n[6]=a*u,n[10]=x*h+f}return n[3]=0,n[7]=0,n[11]=0,n[12]=0,n[13]=0,n[14]=0,n[15]=1,this}makeRotationFromQuaternion(e){return this.compose(md,e,gd)}lookAt(e,n,i){let s=this.elements;return yn.subVectors(e,n),yn.lengthSq()===0&&(yn.z=1),yn.normalize(),Ai.crossVectors(i,yn),Ai.lengthSq()===0&&(Math.abs(i.z)===1?yn.x+=1e-4:yn.z+=1e-4,yn.normalize(),Ai.crossVectors(i,yn)),Ai.normalize(),wo.crossVectors(yn,Ai),s[0]=Ai.x,s[4]=wo.x,s[8]=yn.x,s[1]=Ai.y,s[5]=wo.y,s[9]=yn.y,s[2]=Ai.z,s[6]=wo.z,s[10]=yn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,n){let i=e.elements,s=n.elements,r=this.elements,o=i[0],a=i[4],c=i[8],l=i[12],u=i[1],h=i[5],f=i[9],d=i[13],g=i[2],x=i[6],p=i[10],m=i[14],S=i[3],w=i[7],_=i[11],E=i[15],T=s[0],R=s[4],I=s[8],M=s[12],y=s[1],P=s[5],O=s[9],V=s[13],q=s[2],Y=s[6],X=s[10],te=s[14],L=s[3],$=s[7],Q=s[11],W=s[15];return r[0]=o*T+a*y+c*q+l*L,r[4]=o*R+a*P+c*Y+l*$,r[8]=o*I+a*O+c*X+l*Q,r[12]=o*M+a*V+c*te+l*W,r[1]=u*T+h*y+f*q+d*L,r[5]=u*R+h*P+f*Y+d*$,r[9]=u*I+h*O+f*X+d*Q,r[13]=u*M+h*V+f*te+d*W,r[2]=g*T+x*y+p*q+m*L,r[6]=g*R+x*P+p*Y+m*$,r[10]=g*I+x*O+p*X+m*Q,r[14]=g*M+x*V+p*te+m*W,r[3]=S*T+w*y+_*q+E*L,r[7]=S*R+w*P+_*Y+E*$,r[11]=S*I+w*O+_*X+E*Q,r[15]=S*M+w*V+_*te+E*W,this}multiplyScalar(e){let n=this.elements;return n[0]*=e,n[4]*=e,n[8]*=e,n[12]*=e,n[1]*=e,n[5]*=e,n[9]*=e,n[13]*=e,n[2]*=e,n[6]*=e,n[10]*=e,n[14]*=e,n[3]*=e,n[7]*=e,n[11]*=e,n[15]*=e,this}determinant(){let e=this.elements,n=e[0],i=e[4],s=e[8],r=e[12],o=e[1],a=e[5],c=e[9],l=e[13],u=e[2],h=e[6],f=e[10],d=e[14],g=e[3],x=e[7],p=e[11],m=e[15];return g*(+r*c*h-s*l*h-r*a*f+i*l*f+s*a*d-i*c*d)+x*(+n*c*d-n*l*f+r*o*f-s*o*d+s*l*u-r*c*u)+p*(+n*l*h-n*a*d-r*o*h+i*o*d+r*a*u-i*l*u)+m*(-s*a*u-n*c*h+n*a*f+s*o*h-i*o*f+i*c*u)}transpose(){let e=this.elements,n;return n=e[1],e[1]=e[4],e[4]=n,n=e[2],e[2]=e[8],e[8]=n,n=e[6],e[6]=e[9],e[9]=n,n=e[3],e[3]=e[12],e[12]=n,n=e[7],e[7]=e[13],e[13]=n,n=e[11],e[11]=e[14],e[14]=n,this}setPosition(e,n,i){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=n,s[14]=i),this}invert(){let e=this.elements,n=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],u=e[8],h=e[9],f=e[10],d=e[11],g=e[12],x=e[13],p=e[14],m=e[15],S=h*p*l-x*f*l+x*c*d-a*p*d-h*c*m+a*f*m,w=g*f*l-u*p*l-g*c*d+o*p*d+u*c*m-o*f*m,_=u*x*l-g*h*l+g*a*d-o*x*d-u*a*m+o*h*m,E=g*h*c-u*x*c-g*a*f+o*x*f+u*a*p-o*h*p,T=n*S+i*w+s*_+r*E;if(T===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let R=1/T;return e[0]=S*R,e[1]=(x*f*r-h*p*r-x*s*d+i*p*d+h*s*m-i*f*m)*R,e[2]=(a*p*r-x*c*r+x*s*l-i*p*l-a*s*m+i*c*m)*R,e[3]=(h*c*r-a*f*r-h*s*l+i*f*l+a*s*d-i*c*d)*R,e[4]=w*R,e[5]=(u*p*r-g*f*r+g*s*d-n*p*d-u*s*m+n*f*m)*R,e[6]=(g*c*r-o*p*r-g*s*l+n*p*l+o*s*m-n*c*m)*R,e[7]=(o*f*r-u*c*r+u*s*l-n*f*l-o*s*d+n*c*d)*R,e[8]=_*R,e[9]=(g*h*r-u*x*r-g*i*d+n*x*d+u*i*m-n*h*m)*R,e[10]=(o*x*r-g*a*r+g*i*l-n*x*l-o*i*m+n*a*m)*R,e[11]=(u*a*r-o*h*r-u*i*l+n*h*l+o*i*d-n*a*d)*R,e[12]=E*R,e[13]=(u*x*s-g*h*s+g*i*f-n*x*f-u*i*p+n*h*p)*R,e[14]=(g*a*s-o*x*s-g*i*c+n*x*c+o*i*p-n*a*p)*R,e[15]=(o*h*s-u*a*s+u*i*c-n*h*c-o*i*f+n*a*f)*R,this}scale(e){let n=this.elements,i=e.x,s=e.y,r=e.z;return n[0]*=i,n[4]*=s,n[8]*=r,n[1]*=i,n[5]*=s,n[9]*=r,n[2]*=i,n[6]*=s,n[10]*=r,n[3]*=i,n[7]*=s,n[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,n=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(n,i,s))}makeTranslation(e,n,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,n,0,0,1,i,0,0,0,1),this}makeRotationX(e){let n=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,n,-i,0,0,i,n,0,0,0,0,1),this}makeRotationY(e){let n=Math.cos(e),i=Math.sin(e);return this.set(n,0,i,0,0,1,0,0,-i,0,n,0,0,0,0,1),this}makeRotationZ(e){let n=Math.cos(e),i=Math.sin(e);return this.set(n,-i,0,0,i,n,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,n){let i=Math.cos(n),s=Math.sin(n),r=1-i,o=e.x,a=e.y,c=e.z,l=r*o,u=r*a;return this.set(l*o+i,l*a-s*c,l*c+s*a,0,l*a+s*c,u*a+i,u*c-s*o,0,l*c-s*a,u*c+s*o,r*c*c+i,0,0,0,0,1),this}makeScale(e,n,i){return this.set(e,0,0,0,0,n,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,n,i,s,r,o){return this.set(1,i,r,0,e,1,o,0,n,s,1,0,0,0,0,1),this}compose(e,n,i){let s=this.elements,r=n._x,o=n._y,a=n._z,c=n._w,l=r+r,u=o+o,h=a+a,f=r*l,d=r*u,g=r*h,x=o*u,p=o*h,m=a*h,S=c*l,w=c*u,_=c*h,E=i.x,T=i.y,R=i.z;return s[0]=(1-(x+m))*E,s[1]=(d+_)*E,s[2]=(g-w)*E,s[3]=0,s[4]=(d-_)*T,s[5]=(1-(f+m))*T,s[6]=(p+S)*T,s[7]=0,s[8]=(g+w)*R,s[9]=(p-S)*R,s[10]=(1-(f+x))*R,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,n,i){let s=this.elements,r=Ls.set(s[0],s[1],s[2]).length(),o=Ls.set(s[4],s[5],s[6]).length(),a=Ls.set(s[8],s[9],s[10]).length();this.determinant()<0&&(r=-r),e.x=s[12],e.y=s[13],e.z=s[14],Fn.copy(this);let l=1/r,u=1/o,h=1/a;return Fn.elements[0]*=l,Fn.elements[1]*=l,Fn.elements[2]*=l,Fn.elements[4]*=u,Fn.elements[5]*=u,Fn.elements[6]*=u,Fn.elements[8]*=h,Fn.elements[9]*=h,Fn.elements[10]*=h,n.setFromRotationMatrix(Fn),i.x=r,i.y=o,i.z=a,this}makePerspective(e,n,i,s,r,o,a=Bn,c=!1){let l=this.elements,u=2*r/(n-e),h=2*r/(i-s),f=(n+e)/(n-e),d=(i+s)/(i-s),g,x;if(c)g=r/(o-r),x=o*r/(o-r);else if(a===Bn)g=-(o+r)/(o-r),x=-2*o*r/(o-r);else if(a===Cr)g=-o/(o-r),x=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return l[0]=u,l[4]=0,l[8]=f,l[12]=0,l[1]=0,l[5]=h,l[9]=d,l[13]=0,l[2]=0,l[6]=0,l[10]=g,l[14]=x,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,n,i,s,r,o,a=Bn,c=!1){let l=this.elements,u=2/(n-e),h=2/(i-s),f=-(n+e)/(n-e),d=-(i+s)/(i-s),g,x;if(c)g=1/(o-r),x=o/(o-r);else if(a===Bn)g=-2/(o-r),x=-(o+r)/(o-r);else if(a===Cr)g=-1/(o-r),x=-r/(o-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return l[0]=u,l[4]=0,l[8]=0,l[12]=f,l[1]=0,l[5]=h,l[9]=0,l[13]=d,l[2]=0,l[6]=0,l[10]=g,l[14]=x,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){let n=this.elements,i=e.elements;for(let s=0;s<16;s++)if(n[s]!==i[s])return!1;return!0}fromArray(e,n=0){for(let i=0;i<16;i++)this.elements[i]=e[i+n];return this}toArray(e=[],n=0){let i=this.elements;return e[n]=i[0],e[n+1]=i[1],e[n+2]=i[2],e[n+3]=i[3],e[n+4]=i[4],e[n+5]=i[5],e[n+6]=i[6],e[n+7]=i[7],e[n+8]=i[8],e[n+9]=i[9],e[n+10]=i[10],e[n+11]=i[11],e[n+12]=i[12],e[n+13]=i[13],e[n+14]=i[14],e[n+15]=i[15],e}},Ls=new U,Fn=new ot,md=new U(0,0,0),gd=new U(1,1,1),Ai=new U,wo=new U,yn=new U,Ph=new ot,Dh=new jt,Sn=class t{constructor(e=0,n=0,i=0,s=t.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=n,this._z=i,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,n,i,s=this._order){return this._x=e,this._y=n,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,n=this._order,i=!0){let s=e.elements,r=s[0],o=s[4],a=s[8],c=s[1],l=s[5],u=s[9],h=s[2],f=s[6],d=s[10];switch(n){case"XYZ":this._y=Math.asin($e(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-u,d),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(f,l),this._z=0);break;case"YXZ":this._x=Math.asin(-$e(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(a,d),this._z=Math.atan2(c,l)):(this._y=Math.atan2(-h,r),this._z=0);break;case"ZXY":this._x=Math.asin($e(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-h,d),this._z=Math.atan2(-o,l)):(this._y=0,this._z=Math.atan2(c,r));break;case"ZYX":this._y=Math.asin(-$e(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(f,d),this._z=Math.atan2(c,r)):(this._x=0,this._z=Math.atan2(-o,l));break;case"YZX":this._z=Math.asin($e(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-u,l),this._y=Math.atan2(-h,r)):(this._x=0,this._y=Math.atan2(a,d));break;case"XZY":this._z=Math.asin(-$e(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(f,l),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-u,d),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+n)}return this._order=n,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,n,i){return Ph.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Ph,n,i)}setFromVector3(e,n=this._order){return this.set(e.x,e.y,e.z,n)}reorder(e){return Dh.setFromEuler(this),this.setFromQuaternion(Dh,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],n=0){return e[n]=this._x,e[n+1]=this._y,e[n+2]=this._z,e[n+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Sn.DEFAULT_ORDER="XYZ";var Dr=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},xd=0,Lh=new U,Us=new jt,oi=new ot,Eo=new U,Mr=new U,_d=new U,bd=new jt,Uh=new U(1,0,0),Nh=new U(0,1,0),Fh=new U(0,0,1),Oh={type:"added"},yd={type:"removed"},Ns={type:"childadded",child:null},Nc={type:"childremoved",child:null},$t=class t extends Yn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:xd++}),this.uuid=ar(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=t.DEFAULT_UP.clone();let e=new U,n=new Sn,i=new jt,s=new U(1,1,1);function r(){i.setFromEuler(n,!1)}function o(){n.setFromQuaternion(i,void 0,!1)}n._onChange(r),i._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new ot},normalMatrix:{value:new qe}}),this.matrix=new ot,this.matrixWorld=new ot,this.matrixAutoUpdate=t.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=t.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Dr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,n){this.quaternion.setFromAxisAngle(e,n)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,n){return Us.setFromAxisAngle(e,n),this.quaternion.multiply(Us),this}rotateOnWorldAxis(e,n){return Us.setFromAxisAngle(e,n),this.quaternion.premultiply(Us),this}rotateX(e){return this.rotateOnAxis(Uh,e)}rotateY(e){return this.rotateOnAxis(Nh,e)}rotateZ(e){return this.rotateOnAxis(Fh,e)}translateOnAxis(e,n){return Lh.copy(e).applyQuaternion(this.quaternion),this.position.add(Lh.multiplyScalar(n)),this}translateX(e){return this.translateOnAxis(Uh,e)}translateY(e){return this.translateOnAxis(Nh,e)}translateZ(e){return this.translateOnAxis(Fh,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(oi.copy(this.matrixWorld).invert())}lookAt(e,n,i){e.isVector3?Eo.copy(e):Eo.set(e,n,i);let s=this.parent;this.updateWorldMatrix(!0,!1),Mr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?oi.lookAt(Mr,Eo,this.up):oi.lookAt(Eo,Mr,this.up),this.quaternion.setFromRotationMatrix(oi),s&&(oi.extractRotation(s.matrixWorld),Us.setFromRotationMatrix(oi),this.quaternion.premultiply(Us.invert()))}add(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.add(arguments[n]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Oh),Ns.child=e,this.dispatchEvent(Ns),Ns.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let n=this.children.indexOf(e);return n!==-1&&(e.parent=null,this.children.splice(n,1),e.dispatchEvent(yd),Nc.child=e,this.dispatchEvent(Nc),Nc.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),oi.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),oi.multiply(e.parent.matrixWorld)),e.applyMatrix4(oi),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Oh),Ns.child=e,this.dispatchEvent(Ns),Ns.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,n){if(this[e]===n)return this;for(let i=0,s=this.children.length;i<s;i++){let o=this.children[i].getObjectByProperty(e,n);if(o!==void 0)return o}}getObjectsByProperty(e,n,i=[]){this[e]===n&&i.push(this);let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,n,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Mr,e,_d),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Mr,bd,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let n=this.matrixWorld.elements;return e.set(n[8],n[9],n[10]).normalize()}raycast(){}traverse(e){e(this);let n=this.children;for(let i=0,s=n.length;i<s;i++)n[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let n=this.children;for(let i=0,s=n.length;i<s;i++)n[i].traverseVisible(e)}traverseAncestors(e){let n=this.parent;n!==null&&(e(n),n.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let n=this.children;for(let i=0,s=n.length;i<s;i++)n[i].updateMatrixWorld(e)}updateWorldMatrix(e,n){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),n===!0){let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].updateWorldMatrix(!1,!0)}}toJSON(e){let n=e===void 0||typeof e=="string",i={};n&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,this.name!==""&&(s.name=this.name),this.castShadow===!0&&(s.castShadow=!0),this.receiveShadow===!0&&(s.receiveShadow=!0),this.visible===!1&&(s.visible=!1),this.frustumCulled===!1&&(s.frustumCulled=!1),this.renderOrder!==0&&(s.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(s.matrixAutoUpdate=!1),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),s.instanceInfo=this._instanceInfo.map(a=>({...a})),s.availableInstanceIds=this._availableInstanceIds.slice(),s.availableGeometryIds=this._availableGeometryIds.slice(),s.nextIndexStart=this._nextIndexStart,s.nextVertexStart=this._nextVertexStart,s.geometryCount=this._geometryCount,s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.matricesTexture=this._matricesTexture.toJSON(e),s.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(s.boundingBox=this.boundingBox.toJSON()));function r(a,c){return a[c.uuid]===void 0&&(a[c.uuid]=c.toJSON(e)),c.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let c=a.shapes;if(Array.isArray(c))for(let l=0,u=c.length;l<u;l++){let h=c[l];r(e.shapes,h)}else r(e.shapes,c)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let c=0,l=this.material.length;c<l;c++)a.push(r(e.materials,this.material[c]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){let c=this.animations[a];s.animations.push(r(e.animations,c))}}if(n){let a=o(e.geometries),c=o(e.materials),l=o(e.textures),u=o(e.images),h=o(e.shapes),f=o(e.skeletons),d=o(e.animations),g=o(e.nodes);a.length>0&&(i.geometries=a),c.length>0&&(i.materials=c),l.length>0&&(i.textures=l),u.length>0&&(i.images=u),h.length>0&&(i.shapes=h),f.length>0&&(i.skeletons=f),d.length>0&&(i.animations=d),g.length>0&&(i.nodes=g)}return i.object=s,i;function o(a){let c=[];for(let l in a){let u=a[l];delete u.metadata,c.push(u)}return c}}clone(e){return new this.constructor().copy(this,e)}copy(e,n=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),n===!0)for(let i=0;i<e.children.length;i++){let s=e.children[i];this.add(s.clone())}return this}};$t.DEFAULT_UP=new U(0,1,0);$t.DEFAULT_MATRIX_AUTO_UPDATE=!0;$t.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var On=new U,ai=new U,Fc=new U,ci=new U,Fs=new U,Os=new U,Bh=new U,Oc=new U,Bc=new U,zc=new U,Vc=new At,Hc=new At,Gc=new At,Ii=class t{constructor(e=new U,n=new U,i=new U){this.a=e,this.b=n,this.c=i}static getNormal(e,n,i,s){s.subVectors(i,n),On.subVectors(e,n),s.cross(On);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,n,i,s,r){On.subVectors(s,n),ai.subVectors(i,n),Fc.subVectors(e,n);let o=On.dot(On),a=On.dot(ai),c=On.dot(Fc),l=ai.dot(ai),u=ai.dot(Fc),h=o*l-a*a;if(h===0)return r.set(0,0,0),null;let f=1/h,d=(l*c-a*u)*f,g=(o*u-a*c)*f;return r.set(1-d-g,g,d)}static containsPoint(e,n,i,s){return this.getBarycoord(e,n,i,s,ci)===null?!1:ci.x>=0&&ci.y>=0&&ci.x+ci.y<=1}static getInterpolation(e,n,i,s,r,o,a,c){return this.getBarycoord(e,n,i,s,ci)===null?(c.x=0,c.y=0,"z"in c&&(c.z=0),"w"in c&&(c.w=0),null):(c.setScalar(0),c.addScaledVector(r,ci.x),c.addScaledVector(o,ci.y),c.addScaledVector(a,ci.z),c)}static getInterpolatedAttribute(e,n,i,s,r,o){return Vc.setScalar(0),Hc.setScalar(0),Gc.setScalar(0),Vc.fromBufferAttribute(e,n),Hc.fromBufferAttribute(e,i),Gc.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(Vc,r.x),o.addScaledVector(Hc,r.y),o.addScaledVector(Gc,r.z),o}static isFrontFacing(e,n,i,s){return On.subVectors(i,n),ai.subVectors(e,n),On.cross(ai).dot(s)<0}set(e,n,i){return this.a.copy(e),this.b.copy(n),this.c.copy(i),this}setFromPointsAndIndices(e,n,i,s){return this.a.copy(e[n]),this.b.copy(e[i]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,n,i,s){return this.a.fromBufferAttribute(e,n),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return On.subVectors(this.c,this.b),ai.subVectors(this.a,this.b),On.cross(ai).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return t.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,n){return t.getBarycoord(e,this.a,this.b,this.c,n)}getInterpolation(e,n,i,s,r){return t.getInterpolation(e,this.a,this.b,this.c,n,i,s,r)}containsPoint(e){return t.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return t.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,n){let i=this.a,s=this.b,r=this.c,o,a;Fs.subVectors(s,i),Os.subVectors(r,i),Oc.subVectors(e,i);let c=Fs.dot(Oc),l=Os.dot(Oc);if(c<=0&&l<=0)return n.copy(i);Bc.subVectors(e,s);let u=Fs.dot(Bc),h=Os.dot(Bc);if(u>=0&&h<=u)return n.copy(s);let f=c*h-u*l;if(f<=0&&c>=0&&u<=0)return o=c/(c-u),n.copy(i).addScaledVector(Fs,o);zc.subVectors(e,r);let d=Fs.dot(zc),g=Os.dot(zc);if(g>=0&&d<=g)return n.copy(r);let x=d*l-c*g;if(x<=0&&l>=0&&g<=0)return a=l/(l-g),n.copy(i).addScaledVector(Os,a);let p=u*g-d*h;if(p<=0&&h-u>=0&&d-g>=0)return Bh.subVectors(r,s),a=(h-u)/(h-u+(d-g)),n.copy(s).addScaledVector(Bh,a);let m=1/(p+x+f);return o=x*m,a=f*m,n.copy(i).addScaledVector(Fs,o).addScaledVector(Os,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Nu={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ri={h:0,s:0,l:0},To={h:0,s:0,l:0};function Wc(t,e,n){return n<0&&(n+=1),n>1&&(n-=1),n<1/6?t+(e-t)*6*n:n<1/2?e:n<2/3?t+(e-t)*6*(2/3-n):t}var Ke=class{constructor(e,n,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,n,i)}set(e,n,i){if(n===void 0&&i===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,n,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,n=sn){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,st.colorSpaceToWorking(this,n),this}setRGB(e,n,i,s=st.workingColorSpace){return this.r=e,this.g=n,this.b=i,st.colorSpaceToWorking(this,s),this}setHSL(e,n,i,s=st.workingColorSpace){if(e=bl(e,1),n=$e(n,0,1),i=$e(i,0,1),n===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+n):i+n-i*n,o=2*i-r;this.r=Wc(o,r,e+1/3),this.g=Wc(o,r,e),this.b=Wc(o,r,e-1/3)}return st.colorSpaceToWorking(this,s),this}setStyle(e,n=sn){function i(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,n);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,n);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,n);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,n);if(o===6)return this.setHex(parseInt(r,16),n);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,n);return this}setColorName(e,n=sn){let i=Nu[e.toLowerCase()];return i!==void 0?this.setHex(i,n):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=hi(e.r),this.g=hi(e.g),this.b=hi(e.b),this}copyLinearToSRGB(e){return this.r=Ws(e.r),this.g=Ws(e.g),this.b=Ws(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=sn){return st.workingToColorSpace(Zt.copy(this),e),Math.round($e(Zt.r*255,0,255))*65536+Math.round($e(Zt.g*255,0,255))*256+Math.round($e(Zt.b*255,0,255))}getHexString(e=sn){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,n=st.workingColorSpace){st.workingToColorSpace(Zt.copy(this),n);let i=Zt.r,s=Zt.g,r=Zt.b,o=Math.max(i,s,r),a=Math.min(i,s,r),c,l,u=(a+o)/2;if(a===o)c=0,l=0;else{let h=o-a;switch(l=u<=.5?h/(o+a):h/(2-o-a),o){case i:c=(s-r)/h+(s<r?6:0);break;case s:c=(r-i)/h+2;break;case r:c=(i-s)/h+4;break}c/=6}return e.h=c,e.s=l,e.l=u,e}getRGB(e,n=st.workingColorSpace){return st.workingToColorSpace(Zt.copy(this),n),e.r=Zt.r,e.g=Zt.g,e.b=Zt.b,e}getStyle(e=sn){st.workingToColorSpace(Zt.copy(this),e);let n=Zt.r,i=Zt.g,s=Zt.b;return e!==sn?`color(${e} ${n.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(n*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(e,n,i){return this.getHSL(Ri),this.setHSL(Ri.h+e,Ri.s+n,Ri.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,n){return this.r=e.r+n.r,this.g=e.g+n.g,this.b=e.b+n.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,n){return this.r+=(e.r-this.r)*n,this.g+=(e.g-this.g)*n,this.b+=(e.b-this.b)*n,this}lerpColors(e,n,i){return this.r=e.r+(n.r-e.r)*i,this.g=e.g+(n.g-e.g)*i,this.b=e.b+(n.b-e.b)*i,this}lerpHSL(e,n){this.getHSL(Ri),e.getHSL(To);let i=Ar(Ri.h,To.h,n),s=Ar(Ri.s,To.s,n),r=Ar(Ri.l,To.l,n);return this.setHSL(i,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let n=this.r,i=this.g,s=this.b,r=e.elements;return this.r=r[0]*n+r[3]*i+r[6]*s,this.g=r[1]*n+r[4]*i+r[7]*s,this.b=r[2]*n+r[5]*i+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,n=0){return this.r=e[n],this.g=e[n+1],this.b=e[n+2],this}toArray(e=[],n=0){return e[n]=this.r,e[n+1]=this.g,e[n+2]=this.b,e}fromBufferAttribute(e,n){return this.r=e.getX(n),this.g=e.getY(n),this.b=e.getZ(n),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Zt=new Ke;Ke.NAMES=Nu;var vd=0,fi=class extends Yn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:vd++}),this.uuid=ar(),this.name="",this.type="Material",this.blending=ki,this.side=ui,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=zo,this.blendDst=Vo,this.blendEquation=Pi,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ke(0,0,0),this.blendAlpha=0,this.depthFunc=es,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=$c,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Qi,this.stencilZFail=Qi,this.stencilZPass=Qi,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let n in e){let i=e[n];if(i===void 0){console.warn(`THREE.Material: parameter '${n}' has value of undefined.`);continue}let s=this[n];if(s===void 0){console.warn(`THREE.Material: '${n}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[n]=i}}toJSON(e){let n=e===void 0||typeof e=="string";n&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==ki&&(i.blending=this.blending),this.side!==ui&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==zo&&(i.blendSrc=this.blendSrc),this.blendDst!==Vo&&(i.blendDst=this.blendDst),this.blendEquation!==Pi&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==es&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==$c&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Qi&&(i.stencilFail=this.stencilFail),this.stencilZFail!==Qi&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==Qi&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){let o=[];for(let a in r){let c=r[a];delete c.metadata,o.push(c)}return o}if(n){let r=s(e.textures),o=s(e.images);r.length>0&&(i.textures=r),o.length>0&&(i.images=o)}return i}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let n=e.clippingPlanes,i=null;if(n!==null){let s=n.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=n[r].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}},Lr=class extends fi{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ke(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Sn,this.combine=al,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var Lt=new U,Ao=new Ve,Md=0,Mt=class{constructor(e,n,i=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Md++}),this.name="",this.array=e,this.itemSize=n,this.count=e!==void 0?e.length/n:0,this.normalized=i,this.usage=Qc,this.updateRanges=[],this.gpuType=Gn,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,n){this.updateRanges.push({start:e,count:n})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,n,i){e*=this.itemSize,i*=n.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=n.array[i+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let n=0,i=this.count;n<i;n++)Ao.fromBufferAttribute(this,n),Ao.applyMatrix3(e),this.setXY(n,Ao.x,Ao.y);else if(this.itemSize===3)for(let n=0,i=this.count;n<i;n++)Lt.fromBufferAttribute(this,n),Lt.applyMatrix3(e),this.setXYZ(n,Lt.x,Lt.y,Lt.z);return this}applyMatrix4(e){for(let n=0,i=this.count;n<i;n++)Lt.fromBufferAttribute(this,n),Lt.applyMatrix4(e),this.setXYZ(n,Lt.x,Lt.y,Lt.z);return this}applyNormalMatrix(e){for(let n=0,i=this.count;n<i;n++)Lt.fromBufferAttribute(this,n),Lt.applyNormalMatrix(e),this.setXYZ(n,Lt.x,Lt.y,Lt.z);return this}transformDirection(e){for(let n=0,i=this.count;n<i;n++)Lt.fromBufferAttribute(this,n),Lt.transformDirection(e),this.setXYZ(n,Lt.x,Lt.y,Lt.z);return this}set(e,n=0){return this.array.set(e,n),this}getComponent(e,n){let i=this.array[e*this.itemSize+n];return this.normalized&&(i=Gs(i,this.array)),i}setComponent(e,n,i){return this.normalized&&(i=nn(i,this.array)),this.array[e*this.itemSize+n]=i,this}getX(e){let n=this.array[e*this.itemSize];return this.normalized&&(n=Gs(n,this.array)),n}setX(e,n){return this.normalized&&(n=nn(n,this.array)),this.array[e*this.itemSize]=n,this}getY(e){let n=this.array[e*this.itemSize+1];return this.normalized&&(n=Gs(n,this.array)),n}setY(e,n){return this.normalized&&(n=nn(n,this.array)),this.array[e*this.itemSize+1]=n,this}getZ(e){let n=this.array[e*this.itemSize+2];return this.normalized&&(n=Gs(n,this.array)),n}setZ(e,n){return this.normalized&&(n=nn(n,this.array)),this.array[e*this.itemSize+2]=n,this}getW(e){let n=this.array[e*this.itemSize+3];return this.normalized&&(n=Gs(n,this.array)),n}setW(e,n){return this.normalized&&(n=nn(n,this.array)),this.array[e*this.itemSize+3]=n,this}setXY(e,n,i){return e*=this.itemSize,this.normalized&&(n=nn(n,this.array),i=nn(i,this.array)),this.array[e+0]=n,this.array[e+1]=i,this}setXYZ(e,n,i,s){return e*=this.itemSize,this.normalized&&(n=nn(n,this.array),i=nn(i,this.array),s=nn(s,this.array)),this.array[e+0]=n,this.array[e+1]=i,this.array[e+2]=s,this}setXYZW(e,n,i,s,r){return e*=this.itemSize,this.normalized&&(n=nn(n,this.array),i=nn(i,this.array),s=nn(s,this.array),r=nn(r,this.array)),this.array[e+0]=n,this.array[e+1]=i,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Qc&&(e.usage=this.usage),e}},Ur=class extends Mt{constructor(e,n,i){super(new Int8Array(e),n,i)}};var is=class extends Mt{constructor(e,n,i){super(new Uint16Array(e),n,i)}};var Nr=class extends Mt{constructor(e,n,i){super(new Uint32Array(e),n,i)}};var Pt=class extends Mt{constructor(e,n,i){super(new Float32Array(e),n,i)}},Sd=0,In=new ot,Xc=new $t,Bs=new U,vn=new Kn,Sr=new Kn,Vt=new U,Dn=class t extends Yn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Sd++}),this.uuid=ar(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(yl(e)?Nr:is)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,n){return this.attributes[e]=n,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,n,i=0){this.groups.push({start:e,count:n,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,n){this.drawRange.start=e,this.drawRange.count=n}applyMatrix4(e){let n=this.attributes.position;n!==void 0&&(n.applyMatrix4(e),n.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new qe().getNormalMatrix(e);i.applyNormalMatrix(r),i.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return In.makeRotationFromQuaternion(e),this.applyMatrix4(In),this}rotateX(e){return In.makeRotationX(e),this.applyMatrix4(In),this}rotateY(e){return In.makeRotationY(e),this.applyMatrix4(In),this}rotateZ(e){return In.makeRotationZ(e),this.applyMatrix4(In),this}translate(e,n,i){return In.makeTranslation(e,n,i),this.applyMatrix4(In),this}scale(e,n,i){return In.makeScale(e,n,i),this.applyMatrix4(In),this}lookAt(e){return Xc.lookAt(e),Xc.updateMatrix(),this.applyMatrix4(Xc.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Bs).negate(),this.translate(Bs.x,Bs.y,Bs.z),this}setFromPoints(e){let n=this.getAttribute("position");if(n===void 0){let i=[];for(let s=0,r=e.length;s<r;s++){let o=e[s];i.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Pt(i,3))}else{let i=Math.min(e.length,n.count);for(let s=0;s<i;s++){let r=e[s];n.setXYZ(s,r.x,r.y,r.z||0)}e.length>n.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),n.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Kn);let e=this.attributes.position,n=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new U(-1/0,-1/0,-1/0),new U(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),n)for(let i=0,s=n.length;i<s;i++){let r=n[i];vn.setFromBufferAttribute(r),this.morphTargetsRelative?(Vt.addVectors(this.boundingBox.min,vn.min),this.boundingBox.expandByPoint(Vt),Vt.addVectors(this.boundingBox.max,vn.max),this.boundingBox.expandByPoint(Vt)):(this.boundingBox.expandByPoint(vn.min),this.boundingBox.expandByPoint(vn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Li);let e=this.attributes.position,n=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new U,1/0);return}if(e){let i=this.boundingSphere.center;if(vn.setFromBufferAttribute(e),n)for(let r=0,o=n.length;r<o;r++){let a=n[r];Sr.setFromBufferAttribute(a),this.morphTargetsRelative?(Vt.addVectors(vn.min,Sr.min),vn.expandByPoint(Vt),Vt.addVectors(vn.max,Sr.max),vn.expandByPoint(Vt)):(vn.expandByPoint(Sr.min),vn.expandByPoint(Sr.max))}vn.getCenter(i);let s=0;for(let r=0,o=e.count;r<o;r++)Vt.fromBufferAttribute(e,r),s=Math.max(s,i.distanceToSquared(Vt));if(n)for(let r=0,o=n.length;r<o;r++){let a=n[r],c=this.morphTargetsRelative;for(let l=0,u=a.count;l<u;l++)Vt.fromBufferAttribute(a,l),c&&(Bs.fromBufferAttribute(e,l),Vt.add(Bs)),s=Math.max(s,i.distanceToSquared(Vt))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,n=this.attributes;if(e===null||n.position===void 0||n.normal===void 0||n.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=n.position,s=n.normal,r=n.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Mt(new Float32Array(4*i.count),4));let o=this.getAttribute("tangent"),a=[],c=[];for(let I=0;I<i.count;I++)a[I]=new U,c[I]=new U;let l=new U,u=new U,h=new U,f=new Ve,d=new Ve,g=new Ve,x=new U,p=new U;function m(I,M,y){l.fromBufferAttribute(i,I),u.fromBufferAttribute(i,M),h.fromBufferAttribute(i,y),f.fromBufferAttribute(r,I),d.fromBufferAttribute(r,M),g.fromBufferAttribute(r,y),u.sub(l),h.sub(l),d.sub(f),g.sub(f);let P=1/(d.x*g.y-g.x*d.y);isFinite(P)&&(x.copy(u).multiplyScalar(g.y).addScaledVector(h,-d.y).multiplyScalar(P),p.copy(h).multiplyScalar(d.x).addScaledVector(u,-g.x).multiplyScalar(P),a[I].add(x),a[M].add(x),a[y].add(x),c[I].add(p),c[M].add(p),c[y].add(p))}let S=this.groups;S.length===0&&(S=[{start:0,count:e.count}]);for(let I=0,M=S.length;I<M;++I){let y=S[I],P=y.start,O=y.count;for(let V=P,q=P+O;V<q;V+=3)m(e.getX(V+0),e.getX(V+1),e.getX(V+2))}let w=new U,_=new U,E=new U,T=new U;function R(I){E.fromBufferAttribute(s,I),T.copy(E);let M=a[I];w.copy(M),w.sub(E.multiplyScalar(E.dot(M))).normalize(),_.crossVectors(T,M);let P=_.dot(c[I])<0?-1:1;o.setXYZW(I,w.x,w.y,w.z,P)}for(let I=0,M=S.length;I<M;++I){let y=S[I],P=y.start,O=y.count;for(let V=P,q=P+O;V<q;V+=3)R(e.getX(V+0)),R(e.getX(V+1)),R(e.getX(V+2))}}computeVertexNormals(){let e=this.index,n=this.getAttribute("position");if(n!==void 0){let i=this.getAttribute("normal");if(i===void 0)i=new Mt(new Float32Array(n.count*3),3),this.setAttribute("normal",i);else for(let f=0,d=i.count;f<d;f++)i.setXYZ(f,0,0,0);let s=new U,r=new U,o=new U,a=new U,c=new U,l=new U,u=new U,h=new U;if(e)for(let f=0,d=e.count;f<d;f+=3){let g=e.getX(f+0),x=e.getX(f+1),p=e.getX(f+2);s.fromBufferAttribute(n,g),r.fromBufferAttribute(n,x),o.fromBufferAttribute(n,p),u.subVectors(o,r),h.subVectors(s,r),u.cross(h),a.fromBufferAttribute(i,g),c.fromBufferAttribute(i,x),l.fromBufferAttribute(i,p),a.add(u),c.add(u),l.add(u),i.setXYZ(g,a.x,a.y,a.z),i.setXYZ(x,c.x,c.y,c.z),i.setXYZ(p,l.x,l.y,l.z)}else for(let f=0,d=n.count;f<d;f+=3)s.fromBufferAttribute(n,f+0),r.fromBufferAttribute(n,f+1),o.fromBufferAttribute(n,f+2),u.subVectors(o,r),h.subVectors(s,r),u.cross(h),i.setXYZ(f+0,u.x,u.y,u.z),i.setXYZ(f+1,u.x,u.y,u.z),i.setXYZ(f+2,u.x,u.y,u.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let n=0,i=e.count;n<i;n++)Vt.fromBufferAttribute(e,n),Vt.normalize(),e.setXYZ(n,Vt.x,Vt.y,Vt.z)}toNonIndexed(){function e(a,c){let l=a.array,u=a.itemSize,h=a.normalized,f=new l.constructor(c.length*u),d=0,g=0;for(let x=0,p=c.length;x<p;x++){a.isInterleavedBufferAttribute?d=c[x]*a.data.stride+a.offset:d=c[x]*u;for(let m=0;m<u;m++)f[g++]=l[d++]}return new Mt(f,u,h)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let n=new t,i=this.index.array,s=this.attributes;for(let a in s){let c=s[a],l=e(c,i);n.setAttribute(a,l)}let r=this.morphAttributes;for(let a in r){let c=[],l=r[a];for(let u=0,h=l.length;u<h;u++){let f=l[u],d=e(f,i);c.push(d)}n.morphAttributes[a]=c}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,c=o.length;a<c;a++){let l=o[a];n.addGroup(l.start,l.count,l.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let c=this.parameters;for(let l in c)c[l]!==void 0&&(e[l]=c[l]);return e}e.data={attributes:{}};let n=this.index;n!==null&&(e.data.index={type:n.array.constructor.name,array:Array.prototype.slice.call(n.array)});let i=this.attributes;for(let c in i){let l=i[c];e.data.attributes[c]=l.toJSON(e.data)}let s={},r=!1;for(let c in this.morphAttributes){let l=this.morphAttributes[c],u=[];for(let h=0,f=l.length;h<f;h++){let d=l[h];u.push(d.toJSON(e.data))}u.length>0&&(s[c]=u,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere=a.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let n={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let s=e.attributes;for(let l in s){let u=s[l];this.setAttribute(l,u.clone(n))}let r=e.morphAttributes;for(let l in r){let u=[],h=r[l];for(let f=0,d=h.length;f<d;f++)u.push(h[f].clone(n));this.morphAttributes[l]=u}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let l=0,u=o.length;l<u;l++){let h=o[l];this.addGroup(h.start,h.count,h.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let c=e.boundingSphere;return c!==null&&(this.boundingSphere=c.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},zh=new ot,ji=new $s,Ro=new Li,Vh=new U,Co=new U,Io=new U,Po=new U,qc=new U,Do=new U,Hh=new U,Lo=new U,Ut=class extends $t{constructor(e=new Dn,n=new Lr){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=n,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,n){return super.copy(e,n),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let n=this.geometry.morphAttributes,i=Object.keys(n);if(i.length>0){let s=n[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,n){let i=this.geometry,s=i.attributes.position,r=i.morphAttributes.position,o=i.morphTargetsRelative;n.fromBufferAttribute(s,e);let a=this.morphTargetInfluences;if(r&&a){Do.set(0,0,0);for(let c=0,l=r.length;c<l;c++){let u=a[c],h=r[c];u!==0&&(qc.fromBufferAttribute(h,e),o?Do.addScaledVector(qc,u):Do.addScaledVector(qc.sub(n),u))}n.add(Do)}return n}raycast(e,n){let i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Ro.copy(i.boundingSphere),Ro.applyMatrix4(r),ji.copy(e.ray).recast(e.near),!(Ro.containsPoint(ji.origin)===!1&&(ji.intersectSphere(Ro,Vh)===null||ji.origin.distanceToSquared(Vh)>(e.far-e.near)**2))&&(zh.copy(r).invert(),ji.copy(e.ray).applyMatrix4(zh),!(i.boundingBox!==null&&ji.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,n,ji)))}_computeIntersections(e,n,i){let s,r=this.geometry,o=this.material,a=r.index,c=r.attributes.position,l=r.attributes.uv,u=r.attributes.uv1,h=r.attributes.normal,f=r.groups,d=r.drawRange;if(a!==null)if(Array.isArray(o))for(let g=0,x=f.length;g<x;g++){let p=f[g],m=o[p.materialIndex],S=Math.max(p.start,d.start),w=Math.min(a.count,Math.min(p.start+p.count,d.start+d.count));for(let _=S,E=w;_<E;_+=3){let T=a.getX(_),R=a.getX(_+1),I=a.getX(_+2);s=Uo(this,m,e,i,l,u,h,T,R,I),s&&(s.faceIndex=Math.floor(_/3),s.face.materialIndex=p.materialIndex,n.push(s))}}else{let g=Math.max(0,d.start),x=Math.min(a.count,d.start+d.count);for(let p=g,m=x;p<m;p+=3){let S=a.getX(p),w=a.getX(p+1),_=a.getX(p+2);s=Uo(this,o,e,i,l,u,h,S,w,_),s&&(s.faceIndex=Math.floor(p/3),n.push(s))}}else if(c!==void 0)if(Array.isArray(o))for(let g=0,x=f.length;g<x;g++){let p=f[g],m=o[p.materialIndex],S=Math.max(p.start,d.start),w=Math.min(c.count,Math.min(p.start+p.count,d.start+d.count));for(let _=S,E=w;_<E;_+=3){let T=_,R=_+1,I=_+2;s=Uo(this,m,e,i,l,u,h,T,R,I),s&&(s.faceIndex=Math.floor(_/3),s.face.materialIndex=p.materialIndex,n.push(s))}}else{let g=Math.max(0,d.start),x=Math.min(c.count,d.start+d.count);for(let p=g,m=x;p<m;p+=3){let S=p,w=p+1,_=p+2;s=Uo(this,o,e,i,l,u,h,S,w,_),s&&(s.faceIndex=Math.floor(p/3),n.push(s))}}}};function wd(t,e,n,i,s,r,o,a){let c;if(e.side===on?c=i.intersectTriangle(o,r,s,!0,a):c=i.intersectTriangle(s,r,o,e.side===ui,a),c===null)return null;Lo.copy(a),Lo.applyMatrix4(t.matrixWorld);let l=n.ray.origin.distanceTo(Lo);return l<n.near||l>n.far?null:{distance:l,point:Lo.clone(),object:t}}function Uo(t,e,n,i,s,r,o,a,c,l){t.getVertexPosition(a,Co),t.getVertexPosition(c,Io),t.getVertexPosition(l,Po);let u=wd(t,e,n,i,Co,Io,Po,Hh);if(u){let h=new U;Ii.getBarycoord(Hh,Co,Io,Po,h),s&&(u.uv=Ii.getInterpolatedAttribute(s,a,c,l,h,new Ve)),r&&(u.uv1=Ii.getInterpolatedAttribute(r,a,c,l,h,new Ve)),o&&(u.normal=Ii.getInterpolatedAttribute(o,a,c,l,h,new U),u.normal.dot(i.direction)>0&&u.normal.multiplyScalar(-1));let f={a,b:c,c:l,normal:new U,materialIndex:0};Ii.getNormal(Co,Io,Po,f.normal),u.face=f,u.barycoord=h}return u}var zn=class t extends Dn{constructor(e=1,n=1,i=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:n,depth:i,widthSegments:s,heightSegments:r,depthSegments:o};let a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);let c=[],l=[],u=[],h=[],f=0,d=0;g("z","y","x",-1,-1,i,n,e,o,r,0),g("z","y","x",1,-1,i,n,-e,o,r,1),g("x","z","y",1,1,e,i,n,s,o,2),g("x","z","y",1,-1,e,i,-n,s,o,3),g("x","y","z",1,-1,e,n,i,s,r,4),g("x","y","z",-1,-1,e,n,-i,s,r,5),this.setIndex(c),this.setAttribute("position",new Pt(l,3)),this.setAttribute("normal",new Pt(u,3)),this.setAttribute("uv",new Pt(h,2));function g(x,p,m,S,w,_,E,T,R,I,M){let y=_/R,P=E/I,O=_/2,V=E/2,q=T/2,Y=R+1,X=I+1,te=0,L=0,$=new U;for(let Q=0;Q<X;Q++){let W=Q*P-V;for(let ae=0;ae<Y;ae++){let ge=ae*y-O;$[x]=ge*S,$[p]=W*w,$[m]=q,l.push($.x,$.y,$.z),$[x]=0,$[p]=0,$[m]=T>0?1:-1,u.push($.x,$.y,$.z),h.push(ae/R),h.push(1-Q/I),te+=1}}for(let Q=0;Q<I;Q++)for(let W=0;W<R;W++){let ae=f+W+Y*Q,ge=f+W+Y*(Q+1),we=f+(W+1)+Y*(Q+1),xe=f+(W+1)+Y*Q;c.push(ae,ge,xe),c.push(ge,we,xe),L+=6}a.addGroup(d,L,M),d+=L,f+=te}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function us(t){let e={};for(let n in t){e[n]={};for(let i in t[n]){let s=t[n][i];s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)?s.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[n][i]=null):e[n][i]=s.clone():Array.isArray(s)?e[n][i]=s.slice():e[n][i]=s}}return e}function Qt(t){let e={};for(let n=0;n<t.length;n++){let i=us(t[n]);for(let s in i)e[s]=i[s]}return e}function Ed(t){let e=[];for(let n=0;n<t.length;n++)e.push(t[n].clone());return e}function vl(t){let e=t.getRenderTarget();return e===null?t.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:st.workingColorSpace}var Fu={clone:us,merge:Qt},Td=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ad=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Vn=class extends fi{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Td,this.fragmentShader=Ad,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=us(e.uniforms),this.uniformsGroups=Ed(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let n=super.toJSON(e);n.glslVersion=this.glslVersion,n.uniforms={};for(let s in this.uniforms){let o=this.uniforms[s].value;o&&o.isTexture?n.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?n.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?n.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?n.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?n.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?n.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?n.uniforms[s]={type:"m4",value:o.toArray()}:n.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(n.defines=this.defines),n.vertexShader=this.vertexShader,n.fragmentShader=this.fragmentShader,n.lights=this.lights,n.clipping=this.clipping;let i={};for(let s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(n.extensions=i),n}},Fr=class extends $t{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new ot,this.projectionMatrix=new ot,this.projectionMatrixInverse=new ot,this.coordinateSystem=Bn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,n){return super.copy(e,n),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,n){super.updateWorldMatrix(e,n),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Ci=new U,Gh=new Ve,Wh=new Ve,Kt=class extends Fr{constructor(e=50,n=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=n,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,n){return super.copy(e,n),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let n=.5*this.getFilmHeight()/e;this.fov=Ks*2*Math.atan(n),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(Tr*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return Ks*2*Math.atan(Math.tan(Tr*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,n,i){Ci.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Ci.x,Ci.y).multiplyScalar(-e/Ci.z),Ci.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Ci.x,Ci.y).multiplyScalar(-e/Ci.z)}getViewSize(e,n){return this.getViewBounds(e,Gh,Wh),n.subVectors(Wh,Gh)}setViewOffset(e,n,i,s,r,o){this.aspect=e/n,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=n,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,n=e*Math.tan(Tr*.5*this.fov)/this.zoom,i=2*n,s=this.aspect*i,r=-.5*s,o=this.view;if(this.view!==null&&this.view.enabled){let c=o.fullWidth,l=o.fullHeight;r+=o.offsetX*s/c,n-=o.offsetY*i/l,s*=o.width/c,i*=o.height/l}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,n,n-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let n=super.toJSON(e);return n.object.fov=this.fov,n.object.zoom=this.zoom,n.object.near=this.near,n.object.far=this.far,n.object.focus=this.focus,n.object.aspect=this.aspect,this.view!==null&&(n.object.view=Object.assign({},this.view)),n.object.filmGauge=this.filmGauge,n.object.filmOffset=this.filmOffset,n}},zs=-90,Vs=1,Wo=class extends $t{constructor(e,n,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new Kt(zs,Vs,e,n);s.layers=this.layers,this.add(s);let r=new Kt(zs,Vs,e,n);r.layers=this.layers,this.add(r);let o=new Kt(zs,Vs,e,n);o.layers=this.layers,this.add(o);let a=new Kt(zs,Vs,e,n);a.layers=this.layers,this.add(a);let c=new Kt(zs,Vs,e,n);c.layers=this.layers,this.add(c);let l=new Kt(zs,Vs,e,n);l.layers=this.layers,this.add(l)}updateCoordinateSystem(){let e=this.coordinateSystem,n=this.children.concat(),[i,s,r,o,a,c]=n;for(let l of n)this.remove(l);if(e===Bn)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),c.up.set(0,1,0),c.lookAt(0,0,-1);else if(e===Cr)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),c.up.set(0,-1,0),c.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let l of n)this.add(l),l.updateMatrixWorld()}update(e,n){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,c,l,u]=this.children,h=e.getRenderTarget(),f=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;let x=i.texture.generateMipmaps;i.texture.generateMipmaps=!1,e.setRenderTarget(i,0,s),e.render(n,r),e.setRenderTarget(i,1,s),e.render(n,o),e.setRenderTarget(i,2,s),e.render(n,a),e.setRenderTarget(i,3,s),e.render(n,c),e.setRenderTarget(i,4,s),e.render(n,l),i.texture.generateMipmaps=x,e.setRenderTarget(i,5,s),e.render(n,u),e.setRenderTarget(h,f,d),e.xr.enabled=g,i.texture.needsPMREMUpdate=!0}},Or=class extends rn{constructor(e=[],n=cs,i,s,r,o,a,c,l,u){super(e,n,i,s,r,o,a,c,l,u),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Xo=class extends Zn{constructor(e=1,n={}){super(e,e,n),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},s=[i,i,i,i,i,i];this.texture=new Or(s),this._setTextureOptions(n),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,n){this.texture.type=n.type,this.texture.colorSpace=n.colorSpace,this.texture.generateMipmaps=n.generateMipmaps,this.texture.minFilter=n.minFilter,this.texture.magFilter=n.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new zn(5,5,5),r=new Vn({name:"CubemapFromEquirect",uniforms:us(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:on,blending:pi});r.uniforms.tEquirect.value=n;let o=new Ut(s,r),a=n.minFilter;return n.minFilter===$n&&(n.minFilter=Mn),new Wo(1,10,this).update(e,o),n.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,n=!0,i=!0,s=!0){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(n,i,s);e.setRenderTarget(r)}},li=class extends $t{constructor(){super(),this.isGroup=!0,this.type="Group"}},Rd={type:"move"},Qs=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new li,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new li,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new U,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new U),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new li,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new U,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new U),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let n=this._hand;if(n)for(let i of e.hand.values())this._getHandJoint(n,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,n,i){let s=null,r=null,o=null,a=this._targetRay,c=this._grip,l=this._hand;if(e&&n.session.visibilityState!=="visible-blurred"){if(l&&e.hand){o=!0;for(let x of e.hand.values()){let p=n.getJointPose(x,i),m=this._getHandJoint(l,x);p!==null&&(m.matrix.fromArray(p.transform.matrix),m.matrix.decompose(m.position,m.rotation,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=p.radius),m.visible=p!==null}let u=l.joints["index-finger-tip"],h=l.joints["thumb-tip"],f=u.position.distanceTo(h.position),d=.02,g=.005;l.inputState.pinching&&f>d+g?(l.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!l.inputState.pinching&&f<=d-g&&(l.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else c!==null&&e.gripSpace&&(r=n.getPose(e.gripSpace,i),r!==null&&(c.matrix.fromArray(r.transform.matrix),c.matrix.decompose(c.position,c.rotation,c.scale),c.matrixWorldNeedsUpdate=!0,r.linearVelocity?(c.hasLinearVelocity=!0,c.linearVelocity.copy(r.linearVelocity)):c.hasLinearVelocity=!1,r.angularVelocity?(c.hasAngularVelocity=!0,c.angularVelocity.copy(r.angularVelocity)):c.hasAngularVelocity=!1));a!==null&&(s=n.getPose(e.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.rotation,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(Rd)))}return a!==null&&(a.visible=s!==null),c!==null&&(c.visible=r!==null),l!==null&&(l.visible=o!==null),this}_getHandJoint(e,n){if(e.joints[n.jointName]===void 0){let i=new li;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[n.jointName]=i,e.add(i)}return e.joints[n.jointName]}};var di=class extends $t{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Sn,this.environmentIntensity=1,this.environmentRotation=new Sn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,n){return super.copy(e,n),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let n=super.toJSON(e);return this.fog!==null&&(n.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(n.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(n.object.backgroundIntensity=this.backgroundIntensity),n.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(n.object.environmentIntensity=this.environmentIntensity),n.object.environmentRotation=this.environmentRotation.toArray(),n}};var qo=class extends rn{constructor(e=null,n=1,i=1,s,r,o,a,c,l=Jt,u=Jt,h,f){super(null,o,a,c,l,u,s,r,h,f),this.isDataTexture=!0,this.image={data:e,width:n,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ss=class extends Mt{constructor(e,n,i,s=1){super(e,n,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Hs=new ot,Xh=new ot,No=[],qh=new Kn,Cd=new ot,wr=new Ut,Er=new Li,Br=class extends Ut{constructor(e,n,i){super(e,n),this.isInstancedMesh=!0,this.instanceMatrix=new ss(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,Cd)}computeBoundingBox(){let e=this.geometry,n=this.count;this.boundingBox===null&&(this.boundingBox=new Kn),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<n;i++)this.getMatrixAt(i,Hs),qh.copy(e.boundingBox).applyMatrix4(Hs),this.boundingBox.union(qh)}computeBoundingSphere(){let e=this.geometry,n=this.count;this.boundingSphere===null&&(this.boundingSphere=new Li),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<n;i++)this.getMatrixAt(i,Hs),Er.copy(e.boundingSphere).applyMatrix4(Hs),this.boundingSphere.union(Er)}copy(e,n){return super.copy(e,n),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,n){n.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,n){n.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,n){let i=n.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,o=e*r+1;for(let a=0;a<i.length;a++)i[a]=s[o+a]}raycast(e,n){let i=this.matrixWorld,s=this.count;if(wr.geometry=this.geometry,wr.material=this.material,wr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Er.copy(this.boundingSphere),Er.applyMatrix4(i),e.ray.intersectsSphere(Er)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Hs),Xh.multiplyMatrices(i,Hs),wr.matrixWorld=Xh,wr.raycast(e,No);for(let o=0,a=No.length;o<a;o++){let c=No[o];c.instanceId=r,c.object=this,n.push(c)}No.length=0}}setColorAt(e,n){this.instanceColor===null&&(this.instanceColor=new ss(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),n.toArray(this.instanceColor.array,e*3)}setMatrixAt(e,n){n.toArray(this.instanceMatrix.array,e*16)}setMorphAt(e,n){let i=n.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new qo(new Float32Array(s*this.count),s,this.count,ba,Gn));let r=this.morphTexture.source.data.data,o=0;for(let l=0;l<i.length;l++)o+=i[l];let a=this.geometry.morphTargetsRelative?1:1-o,c=s*e;r[c]=a,r.set(i,c+1)}updateMorphTargets(){}dispose(){this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},Yc=new U,Id=new U,Pd=new qe,Pn=class{constructor(e=new U(1,0,0),n=0){this.isPlane=!0,this.normal=e,this.constant=n}set(e,n){return this.normal.copy(e),this.constant=n,this}setComponents(e,n,i,s){return this.normal.set(e,n,i),this.constant=s,this}setFromNormalAndCoplanarPoint(e,n){return this.normal.copy(e),this.constant=-n.dot(this.normal),this}setFromCoplanarPoints(e,n,i){let s=Yc.subVectors(i,n).cross(Id.subVectors(e,n)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,n){return n.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,n){let i=e.delta(Yc),s=this.normal.dot(i);if(s===0)return this.distanceToPoint(e.start)===0?n.copy(e.start):null;let r=-(e.start.dot(this.normal)+this.constant)/s;return r<0||r>1?null:n.copy(e.start).addScaledVector(i,r)}intersectsLine(e){let n=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return n<0&&i>0||i<0&&n>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,n){let i=n||Pd.getNormalMatrix(e),s=this.coplanarPoint(Yc).applyMatrix4(e),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},$i=new Li,Dd=new Ve(.5,.5),Fo=new U,ks=class{constructor(e=new Pn,n=new Pn,i=new Pn,s=new Pn,r=new Pn,o=new Pn){this.planes=[e,n,i,s,r,o]}set(e,n,i,s,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(n),a[2].copy(i),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){let n=this.planes;for(let i=0;i<6;i++)n[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,n=Bn,i=!1){let s=this.planes,r=e.elements,o=r[0],a=r[1],c=r[2],l=r[3],u=r[4],h=r[5],f=r[6],d=r[7],g=r[8],x=r[9],p=r[10],m=r[11],S=r[12],w=r[13],_=r[14],E=r[15];if(s[0].setComponents(l-o,d-u,m-g,E-S).normalize(),s[1].setComponents(l+o,d+u,m+g,E+S).normalize(),s[2].setComponents(l+a,d+h,m+x,E+w).normalize(),s[3].setComponents(l-a,d-h,m-x,E-w).normalize(),i)s[4].setComponents(c,f,p,_).normalize(),s[5].setComponents(l-c,d-f,m-p,E-_).normalize();else if(s[4].setComponents(l-c,d-f,m-p,E-_).normalize(),n===Bn)s[5].setComponents(l+c,d+f,m+p,E+_).normalize();else if(n===Cr)s[5].setComponents(c,f,p,_).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+n);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),$i.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let n=e.geometry;n.boundingSphere===null&&n.computeBoundingSphere(),$i.copy(n.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere($i)}intersectsSprite(e){$i.center.set(0,0,0);let n=Dd.distanceTo(e.center);return $i.radius=.7071067811865476+n,$i.applyMatrix4(e.matrixWorld),this.intersectsSphere($i)}intersectsSphere(e){let n=this.planes,i=e.center,s=-e.radius;for(let r=0;r<6;r++)if(n[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(e){let n=this.planes;for(let i=0;i<6;i++){let s=n[i];if(Fo.x=s.normal.x>0?e.max.x:e.min.x,Fo.y=s.normal.y>0?e.max.y:e.min.y,Fo.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(Fo)<0)return!1}return!0}containsPoint(e){let n=this.planes;for(let i=0;i<6;i++)if(n[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var rs=class extends rn{constructor(e,n,i,s,r,o,a,c,l,u,h,f){super(null,o,a,c,l,u,s,r,h,f),this.isCompressedTexture=!0,this.image={width:n,height:i},this.mipmaps=e,this.flipY=!1,this.generateMipmaps=!1}};var zr=class extends rn{constructor(e,n,i=Bi,s,r,o,a=Jt,c=Jt,l,u=Ys,h=1){if(u!==Ys&&u!==or)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let f={width:e,height:n,depth:h};super(f,s,r,o,a,c,u,i,l),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Di(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let n=super.toJSON(e);return this.compareFunction!==null&&(n.compareFunction=this.compareFunction),n}},Vr=class extends rn{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}};var Hr=class t extends Dn{constructor(e=1,n=1,i=1,s=32,r=1,o=!1,a=0,c=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:n,height:i,radialSegments:s,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:c};let l=this;s=Math.floor(s),r=Math.floor(r);let u=[],h=[],f=[],d=[],g=0,x=[],p=i/2,m=0;S(),o===!1&&(e>0&&w(!0),n>0&&w(!1)),this.setIndex(u),this.setAttribute("position",new Pt(h,3)),this.setAttribute("normal",new Pt(f,3)),this.setAttribute("uv",new Pt(d,2));function S(){let _=new U,E=new U,T=0,R=(n-e)/i;for(let I=0;I<=r;I++){let M=[],y=I/r,P=y*(n-e)+e;for(let O=0;O<=s;O++){let V=O/s,q=V*c+a,Y=Math.sin(q),X=Math.cos(q);E.x=P*Y,E.y=-y*i+p,E.z=P*X,h.push(E.x,E.y,E.z),_.set(Y,R,X).normalize(),f.push(_.x,_.y,_.z),d.push(V,1-y),M.push(g++)}x.push(M)}for(let I=0;I<s;I++)for(let M=0;M<r;M++){let y=x[M][I],P=x[M+1][I],O=x[M+1][I+1],V=x[M][I+1];(e>0||M!==0)&&(u.push(y,P,V),T+=3),(n>0||M!==r-1)&&(u.push(P,O,V),T+=3)}l.addGroup(m,T,0),m+=T}function w(_){let E=g,T=new Ve,R=new U,I=0,M=_===!0?e:n,y=_===!0?1:-1;for(let O=1;O<=s;O++)h.push(0,p*y,0),f.push(0,y,0),d.push(.5,.5),g++;let P=g;for(let O=0;O<=s;O++){let q=O/s*c+a,Y=Math.cos(q),X=Math.sin(q);R.x=M*X,R.y=p*y,R.z=M*Y,h.push(R.x,R.y,R.z),f.push(0,y,0),T.x=Y*.5+.5,T.y=X*.5*y+.5,d.push(T.x,T.y),g++}for(let O=0;O<s;O++){let V=E+O,q=P+O;_===!0?u.push(q,q+1,V):u.push(q+1,q,V),I+=3}l.addGroup(m,I,_===!0?1:2),m+=I}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}};var Yo=class t extends Dn{constructor(e=[],n=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:n,radius:i,detail:s};let r=[],o=[];a(s),l(i),u(),this.setAttribute("position",new Pt(r,3)),this.setAttribute("normal",new Pt(r.slice(),3)),this.setAttribute("uv",new Pt(o,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function a(S){let w=new U,_=new U,E=new U;for(let T=0;T<n.length;T+=3)d(n[T+0],w),d(n[T+1],_),d(n[T+2],E),c(w,_,E,S)}function c(S,w,_,E){let T=E+1,R=[];for(let I=0;I<=T;I++){R[I]=[];let M=S.clone().lerp(_,I/T),y=w.clone().lerp(_,I/T),P=T-I;for(let O=0;O<=P;O++)O===0&&I===T?R[I][O]=M:R[I][O]=M.clone().lerp(y,O/P)}for(let I=0;I<T;I++)for(let M=0;M<2*(T-I)-1;M++){let y=Math.floor(M/2);M%2===0?(f(R[I][y+1]),f(R[I+1][y]),f(R[I][y])):(f(R[I][y+1]),f(R[I+1][y+1]),f(R[I+1][y]))}}function l(S){let w=new U;for(let _=0;_<r.length;_+=3)w.x=r[_+0],w.y=r[_+1],w.z=r[_+2],w.normalize().multiplyScalar(S),r[_+0]=w.x,r[_+1]=w.y,r[_+2]=w.z}function u(){let S=new U;for(let w=0;w<r.length;w+=3){S.x=r[w+0],S.y=r[w+1],S.z=r[w+2];let _=p(S)/2/Math.PI+.5,E=m(S)/Math.PI+.5;o.push(_,1-E)}g(),h()}function h(){for(let S=0;S<o.length;S+=6){let w=o[S+0],_=o[S+2],E=o[S+4],T=Math.max(w,_,E),R=Math.min(w,_,E);T>.9&&R<.1&&(w<.2&&(o[S+0]+=1),_<.2&&(o[S+2]+=1),E<.2&&(o[S+4]+=1))}}function f(S){r.push(S.x,S.y,S.z)}function d(S,w){let _=S*3;w.x=e[_+0],w.y=e[_+1],w.z=e[_+2]}function g(){let S=new U,w=new U,_=new U,E=new U,T=new Ve,R=new Ve,I=new Ve;for(let M=0,y=0;M<r.length;M+=9,y+=6){S.set(r[M+0],r[M+1],r[M+2]),w.set(r[M+3],r[M+4],r[M+5]),_.set(r[M+6],r[M+7],r[M+8]),T.set(o[y+0],o[y+1]),R.set(o[y+2],o[y+3]),I.set(o[y+4],o[y+5]),E.copy(S).add(w).add(_).divideScalar(3);let P=p(E);x(T,y+0,S,P),x(R,y+2,w,P),x(I,y+4,_,P)}}function x(S,w,_,E){E<0&&S.x===1&&(o[w]=S.x-1),_.x===0&&_.z===0&&(o[w]=E/2/Math.PI+.5)}function p(S){return Math.atan2(S.z,-S.x)}function m(S){return Math.atan2(-S.y,Math.sqrt(S.x*S.x+S.z*S.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.vertices,e.indices,e.radius,e.details)}};var Gr=class t extends Yo{constructor(e=1,n=0){let i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,e,n),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:n}}static fromJSON(e){return new t(e.radius,e.detail)}};var os=class t extends Dn{constructor(e=1,n=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:n,widthSegments:i,heightSegments:s};let r=e/2,o=n/2,a=Math.floor(i),c=Math.floor(s),l=a+1,u=c+1,h=e/a,f=n/c,d=[],g=[],x=[],p=[];for(let m=0;m<u;m++){let S=m*f-o;for(let w=0;w<l;w++){let _=w*h-r;g.push(_,-S,0),x.push(0,0,1),p.push(w/a),p.push(1-m/c)}}for(let m=0;m<c;m++)for(let S=0;S<a;S++){let w=S+l*m,_=S+l*(m+1),E=S+1+l*(m+1),T=S+1+l*m;d.push(w,_,T),d.push(_,E,T)}this.setIndex(d),this.setAttribute("position",new Pt(g,3)),this.setAttribute("normal",new Pt(x,3)),this.setAttribute("uv",new Pt(p,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.width,e.height,e.widthSegments,e.heightSegments)}};var Wr=class extends fi{constructor(e){super(),this.isShadowMaterial=!0,this.type="ShadowMaterial",this.color=new Ke(0),this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.fog=e.fog,this}};var wn=class extends fi{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ke(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ke(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=gl,this.normalScale=new Ve(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Sn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var Zo=class extends fi{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Su,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Ko=class extends fi{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Oo(t,e){return!t||t.constructor===e?t:typeof e.BYTES_PER_ELEMENT=="number"?new e(t):Array.prototype.slice.call(t)}function Ld(t){return ArrayBuffer.isView(t)&&!(t instanceof DataView)}var as=class{constructor(e,n,i,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new n.constructor(i),this.sampleValues=n,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let n=this.parameterPositions,i=this._cachedIndex,s=n[i],r=n[i-1];n:{e:{let o;t:{i:if(!(e<s)){for(let a=i+2;;){if(s===void 0){if(e<r)break i;return i=n.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===a)break;if(r=s,s=n[++i],e<s)break e}o=n.length;break t}if(!(e>=r)){let a=n[1];e<a&&(i=2,r=a);for(let c=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===c)break;if(s=r,r=n[--i-1],e>=r)break e}o=i,i=0;break t}break n}for(;i<o;){let a=i+o>>>1;e<n[a]?o=a:i=a+1}if(s=n[i],r=n[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return i=n.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,s)}return this.interpolate_(i,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let n=this.resultBuffer,i=this.sampleValues,s=this.valueSize,r=e*s;for(let o=0;o!==s;++o)n[o]=i[r+o];return n}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},Jo=class extends as{constructor(e,n,i,s){super(e,n,i,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Kc,endingEnd:Kc}}intervalChanged_(e,n,i){let s=this.parameterPositions,r=e-2,o=e+1,a=s[r],c=s[o];if(a===void 0)switch(this.getSettings_().endingStart){case Jc:r=e,a=2*n-i;break;case jc:r=s.length-2,a=n+s[r]-s[r+1];break;default:r=e,a=i}if(c===void 0)switch(this.getSettings_().endingEnd){case Jc:o=e,c=2*i-n;break;case jc:o=1,c=i+s[1]-s[0];break;default:o=e-1,c=n}let l=(i-n)*.5,u=this.valueSize;this._weightPrev=l/(n-a),this._weightNext=l/(c-i),this._offsetPrev=r*u,this._offsetNext=o*u}interpolate_(e,n,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=e*a,l=c-a,u=this._offsetPrev,h=this._offsetNext,f=this._weightPrev,d=this._weightNext,g=(i-n)/(s-n),x=g*g,p=x*g,m=-f*p+2*f*x-f*g,S=(1+f)*p+(-1.5-2*f)*x+(-.5+f)*g+1,w=(-1-d)*p+(1.5+d)*x+.5*g,_=d*p-d*x;for(let E=0;E!==a;++E)r[E]=m*o[u+E]+S*o[l+E]+w*o[c+E]+_*o[h+E];return r}},jo=class extends as{constructor(e,n,i,s){super(e,n,i,s)}interpolate_(e,n,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=e*a,l=c-a,u=(i-n)/(s-n),h=1-u;for(let f=0;f!==a;++f)r[f]=o[l+f]*h+o[c+f]*u;return r}},$o=class extends as{constructor(e,n,i,s){super(e,n,i,s)}interpolate_(e){return this.copySampleValue_(e-1)}},En=class{constructor(e,n,i,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(n===void 0||n.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Oo(n,this.TimeBufferType),this.values=Oo(i,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let n=e.constructor,i;if(n.toJSON!==this.toJSON)i=n.toJSON(e);else{i={name:e.name,times:Oo(e.times,Array),values:Oo(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(i.interpolation=s)}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new $o(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new jo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Jo(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let n;switch(e){case ts:n=this.InterpolantFactoryMethodDiscrete;break;case Zs:n=this.InterpolantFactoryMethodLinear;break;case Bo:n=this.InterpolantFactoryMethodSmooth;break}if(n===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return console.warn("THREE.KeyframeTrack:",i),this}return this.createInterpolant=n,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ts;case this.InterpolantFactoryMethodLinear:return Zs;case this.InterpolantFactoryMethodSmooth:return Bo}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let n=this.times;for(let i=0,s=n.length;i!==s;++i)n[i]+=e}return this}scale(e){if(e!==1){let n=this.times;for(let i=0,s=n.length;i!==s;++i)n[i]*=e}return this}trim(e,n){let i=this.times,s=i.length,r=0,o=s-1;for(;r!==s&&i[r]<e;)++r;for(;o!==-1&&i[o]>n;)--o;if(++o,r!==0||o!==s){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=i.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,n=this.getValueSize();n-Math.floor(n)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,s=this.values,r=i.length;r===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let c=i[a];if(typeof c=="number"&&isNaN(c)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,a,c),e=!1;break}if(o!==null&&o>c){console.error("THREE.KeyframeTrack: Out of order keys.",this,a,c,o),e=!1;break}o=c}if(s!==void 0&&Ld(s))for(let a=0,c=s.length;a!==c;++a){let l=s[a];if(isNaN(l)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,a,l),e=!1;break}}return e}optimize(){let e=this.times.slice(),n=this.values.slice(),i=this.getValueSize(),s=this.getInterpolation()===Bo,r=e.length-1,o=1;for(let a=1;a<r;++a){let c=!1,l=e[a],u=e[a+1];if(l!==u&&(a!==1||l!==e[0]))if(s)c=!0;else{let h=a*i,f=h-i,d=h+i;for(let g=0;g!==i;++g){let x=n[h+g];if(x!==n[f+g]||x!==n[d+g]){c=!0;break}}}if(c){if(a!==o){e[o]=e[a];let h=a*i,f=o*i;for(let d=0;d!==i;++d)n[f+d]=n[h+d]}++o}}if(r>0){e[o]=e[r];for(let a=r*i,c=o*i,l=0;l!==i;++l)n[c+l]=n[a+l];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=n.slice(0,o*i)):(this.times=e,this.values=n),this}clone(){let e=this.times.slice(),n=this.values.slice(),i=this.constructor,s=new i(this.name,e,n);return s.createInterpolant=this.createInterpolant,s}};En.prototype.ValueTypeName="";En.prototype.TimeBufferType=Float32Array;En.prototype.ValueBufferType=Float32Array;En.prototype.DefaultInterpolation=Zs;var Ui=class extends En{constructor(e,n,i){super(e,n,i)}};Ui.prototype.ValueTypeName="bool";Ui.prototype.ValueBufferType=Array;Ui.prototype.DefaultInterpolation=ts;Ui.prototype.InterpolantFactoryMethodLinear=void 0;Ui.prototype.InterpolantFactoryMethodSmooth=void 0;var Qo=class extends En{constructor(e,n,i,s){super(e,n,i,s)}};Qo.prototype.ValueTypeName="color";var ko=class extends En{constructor(e,n,i,s){super(e,n,i,s)}};ko.prototype.ValueTypeName="number";var ea=class extends as{constructor(e,n,i,s){super(e,n,i,s)}interpolate_(e,n,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=(i-n)/(s-n),l=e*a;for(let u=l+a;l!==u;l+=4)jt.slerpFlat(r,0,o,l-a,o,l,c);return r}},Xr=class extends En{constructor(e,n,i,s){super(e,n,i,s)}InterpolantFactoryMethodLinear(e){return new ea(this.times,this.values,this.getValueSize(),e)}};Xr.prototype.ValueTypeName="quaternion";Xr.prototype.InterpolantFactoryMethodSmooth=void 0;var Ni=class extends En{constructor(e,n,i){super(e,n,i)}};Ni.prototype.ValueTypeName="string";Ni.prototype.ValueBufferType=Array;Ni.prototype.DefaultInterpolation=ts;Ni.prototype.InterpolantFactoryMethodLinear=void 0;Ni.prototype.InterpolantFactoryMethodSmooth=void 0;var ta=class extends En{constructor(e,n,i,s){super(e,n,i,s)}};ta.prototype.ValueTypeName="vector";var na=class{constructor(e,n,i){let s=this,r=!1,o=0,a=0,c,l=[];this.onStart=void 0,this.onLoad=e,this.onProgress=n,this.onError=i,this.abortController=new AbortController,this.itemStart=function(u){a++,r===!1&&s.onStart!==void 0&&s.onStart(u,o,a),r=!0},this.itemEnd=function(u){o++,s.onProgress!==void 0&&s.onProgress(u,o,a),o===a&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(u){s.onError!==void 0&&s.onError(u)},this.resolveURL=function(u){return c?c(u):u},this.setURLModifier=function(u){return c=u,this},this.addHandler=function(u,h){return l.push(u,h),this},this.removeHandler=function(u){let h=l.indexOf(u);return h!==-1&&l.splice(h,2),this},this.getHandler=function(u){for(let h=0,f=l.length;h<f;h+=2){let d=l[h],g=l[h+1];if(d.global&&(d.lastIndex=0),d.test(u))return g}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},Ou=new na,ia=class{constructor(e){this.manager=e!==void 0?e:Ou,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,n){let i=this;return new Promise(function(s,r){i.load(e,s,n,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};ia.DEFAULT_MATERIAL_NAME="__DEFAULT";var qr=class extends $t{constructor(e,n=1){super(),this.isLight=!0,this.type="Light",this.color=new Ke(e),this.intensity=n}dispose(){}copy(e,n){return super.copy(e,n),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let n=super.toJSON(e);return n.object.color=this.color.getHex(),n.object.intensity=this.intensity,this.groundColor!==void 0&&(n.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(n.object.distance=this.distance),this.angle!==void 0&&(n.object.angle=this.angle),this.decay!==void 0&&(n.object.decay=this.decay),this.penumbra!==void 0&&(n.object.penumbra=this.penumbra),this.shadow!==void 0&&(n.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(n.object.target=this.target.uuid),n}},Yr=class extends qr{constructor(e,n,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy($t.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ke(n)}copy(e,n){return super.copy(e,n),this.groundColor.copy(e.groundColor),this}},Zc=new ot,Yh=new U,Zh=new U,kc=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ve(512,512),this.mapType=Hn,this.map=null,this.mapPass=null,this.matrix=new ot,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new ks,this._frameExtents=new Ve(1,1),this._viewportCount=1,this._viewports=[new At(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let n=this.camera,i=this.matrix;Yh.setFromMatrixPosition(e.matrixWorld),n.position.copy(Yh),Zh.setFromMatrixPosition(e.target.matrixWorld),n.lookAt(Zh),n.updateMatrixWorld(),Zc.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse),this._frustum.setFromProjectionMatrix(Zc,n.coordinateSystem,n.reversedDepth),n.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(Zc)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var Jn=class extends Fr{constructor(e=-1,n=1,i=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=n,this.top=i,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,n){return super.copy(e,n),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,n,i,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=n,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),n=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=i-e,o=i+e,a=s+n,c=s-n;if(this.view!==null&&this.view.enabled){let l=(this.right-this.left)/this.view.fullWidth/this.zoom,u=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=l*this.view.offsetX,o=r+l*this.view.width,a-=u*this.view.offsetY,c=a-u*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,c,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let n=super.toJSON(e);return n.object.zoom=this.zoom,n.object.left=this.left,n.object.right=this.right,n.object.top=this.top,n.object.bottom=this.bottom,n.object.near=this.near,n.object.far=this.far,this.view!==null&&(n.object.view=Object.assign({},this.view)),n}},el=class extends kc{constructor(){super(new Jn(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},er=class extends qr{constructor(e,n){super(e,n),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy($t.DEFAULT_UP),this.updateMatrix(),this.target=new $t,this.shadow=new el}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var sa=class extends Kt{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var Ml="\\[\\]\\.:\\/",Ud=new RegExp("["+Ml+"]","g"),Sl="[^"+Ml+"]",Nd="[^"+Ml.replace("\\.","")+"]",Fd=/((?:WC+[\/:])*)/.source.replace("WC",Sl),Od=/(WCOD+)?/.source.replace("WCOD",Nd),Bd=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Sl),zd=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Sl),Vd=new RegExp("^"+Fd+Od+Bd+zd+"$"),Hd=["material","materials","bones","map"],tl=class{constructor(e,n,i){let s=i||lt.parseTrackName(n);this._targetGroup=e,this._bindings=e.subscribe_(n,s)}getValue(e,n){this.bind();let i=this._targetGroup.nCachedObjects_,s=this._bindings[i];s!==void 0&&s.getValue(e,n)}setValue(e,n){let i=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=i.length;s!==r;++s)i[s].setValue(e,n)}bind(){let e=this._bindings;for(let n=this._targetGroup.nCachedObjects_,i=e.length;n!==i;++n)e[n].bind()}unbind(){let e=this._bindings;for(let n=this._targetGroup.nCachedObjects_,i=e.length;n!==i;++n)e[n].unbind()}},lt=class t{constructor(e,n,i){this.path=n,this.parsedPath=i||t.parseTrackName(n),this.node=t.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,n,i){return e&&e.isAnimationObjectGroup?new t.Composite(e,n,i):new t(e,n,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Ud,"")}static parseTrackName(e){let n=Vd.exec(e);if(n===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:n[2],objectName:n[3],objectIndex:n[4],propertyName:n[5],propertyIndex:n[6]},s=i.nodeName&&i.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=i.nodeName.substring(s+1);Hd.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,s),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,n){if(n===void 0||n===""||n==="."||n===-1||n===e.name||n===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(n);if(i!==void 0)return i}if(e.children){let i=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===n||a.uuid===n)return a;let c=i(a.children);if(c)return c}return null},s=i(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,n){e[n]=this.targetObject[this.propertyName]}_getValue_array(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)e[n++]=i[s]}_getValue_arrayElement(e,n){e[n]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,n){this.resolvedProperty.toArray(e,n)}_setValue_direct(e,n){this.targetObject[this.propertyName]=e[n]}_setValue_direct_setNeedsUpdate(e,n){this.targetObject[this.propertyName]=e[n],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,n){this.targetObject[this.propertyName]=e[n],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[n++]}_setValue_array_setNeedsUpdate(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[n++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[n++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,n){this.resolvedProperty[this.propertyIndex]=e[n]}_setValue_arrayElement_setNeedsUpdate(e,n){this.resolvedProperty[this.propertyIndex]=e[n],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,n){this.resolvedProperty[this.propertyIndex]=e[n],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,n){this.resolvedProperty.fromArray(e,n)}_setValue_fromArray_setNeedsUpdate(e,n){this.resolvedProperty.fromArray(e,n),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,n){this.resolvedProperty.fromArray(e,n),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,n){this.bind(),this.getValue(e,n)}_setValue_unbound(e,n){this.bind(),this.setValue(e,n)}bind(){let e=this.node,n=this.parsedPath,i=n.objectName,s=n.propertyName,r=n.propertyIndex;if(e||(e=t.findNode(this.rootNode,n.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let l=n.objectIndex;switch(i){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let u=0;u<e.length;u++)if(e[u].name===l){l=u;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[i]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[i]}if(l!==void 0){if(e[l]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[l]}}let o=e[s];if(o===void 0){let l=n.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+l+"."+s+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?a=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=s;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};lt.Composite=tl;lt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};lt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};lt.prototype.GetterByBindingType=[lt.prototype._getValue_direct,lt.prototype._getValue_array,lt.prototype._getValue_arrayElement,lt.prototype._getValue_toArray];lt.prototype.SetterByBindingTypeAndVersioning=[[lt.prototype._setValue_direct,lt.prototype._setValue_direct_setNeedsUpdate,lt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[lt.prototype._setValue_array,lt.prototype._setValue_array_setNeedsUpdate,lt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[lt.prototype._setValue_arrayElement,lt.prototype._setValue_arrayElement_setNeedsUpdate,lt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[lt.prototype._setValue_fromArray,lt.prototype._setValue_fromArray_setNeedsUpdate,lt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Gx=new Float32Array(1);var tr=class{constructor(e=1,n=0,i=0){this.radius=e,this.phi=n,this.theta=i}set(e,n,i){return this.radius=e,this.phi=n,this.theta=i,this}copy(e){return this.radius=e.radius,this.phi=e.phi,this.theta=e.theta,this}makeSafe(){return this.phi=$e(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(e){return this.setFromCartesianCoords(e.x,e.y,e.z)}setFromCartesianCoords(e,n,i){return this.radius=Math.sqrt(e*e+n*n+i*i),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(e,i),this.phi=Math.acos($e(n/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}};var Zr=class extends Yn{constructor(e,n=null){super(),this.object=e,this.domElement=n,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){if(e===void 0){console.warn("THREE.Controls: connect() now requires an element.");return}this.domElement!==null&&this.disconnect(),this.domElement=e}disconnect(){}dispose(){}update(){}};function wl(t,e,n,i){let s=Gd(i);switch(n){case dl:return t*e;case ba:return t*e/s.components*s.byteLength;case ya:return t*e/s.components*s.byteLength;case ml:return t*e*2/s.components*s.byteLength;case va:return t*e*2/s.components*s.byteLength;case pl:return t*e*3/s.components*s.byteLength;case un:return t*e*4/s.components*s.byteLength;case Ma:return t*e*4/s.components*s.byteLength;case Jr:case jr:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*8;case $r:case Qr:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case wa:case Ta:return Math.max(t,16)*Math.max(e,8)/4;case Sa:case Ea:return Math.max(t,8)*Math.max(e,8)/2;case Aa:case Ra:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*8;case Ca:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case Ia:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case Pa:return Math.floor((t+4)/5)*Math.floor((e+3)/4)*16;case Da:return Math.floor((t+4)/5)*Math.floor((e+4)/5)*16;case La:return Math.floor((t+5)/6)*Math.floor((e+4)/5)*16;case Ua:return Math.floor((t+5)/6)*Math.floor((e+5)/6)*16;case Na:return Math.floor((t+7)/8)*Math.floor((e+4)/5)*16;case Fa:return Math.floor((t+7)/8)*Math.floor((e+5)/6)*16;case Oa:return Math.floor((t+7)/8)*Math.floor((e+7)/8)*16;case Ba:return Math.floor((t+9)/10)*Math.floor((e+4)/5)*16;case za:return Math.floor((t+9)/10)*Math.floor((e+5)/6)*16;case Va:return Math.floor((t+9)/10)*Math.floor((e+7)/8)*16;case Ha:return Math.floor((t+9)/10)*Math.floor((e+9)/10)*16;case Ga:return Math.floor((t+11)/12)*Math.floor((e+9)/10)*16;case Wa:return Math.floor((t+11)/12)*Math.floor((e+11)/12)*16;case Xa:case qa:case Ya:return Math.ceil(t/4)*Math.ceil(e/4)*16;case Za:case Ka:return Math.ceil(t/4)*Math.ceil(e/4)*8;case Ja:case ja:return Math.ceil(t/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${n} format.`)}function Gd(t){switch(t){case Hn:case ll:return{byteLength:1,components:1};case ir:case hl:case sr:return{byteLength:2,components:1};case xa:case _a:return{byteLength:2,components:4};case Bi:case ga:case Gn:return{byteLength:4,components:1};case ul:case fl:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${t}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function cf(){let t=null,e=!1,n=null,i=null;function s(r,o){n(r,o),i=t.requestAnimationFrame(s)}return{start:function(){e!==!0&&n!==null&&(i=t.requestAnimationFrame(s),e=!0)},stop:function(){t.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(r){n=r},setContext:function(r){t=r}}}function Wd(t){let e=new WeakMap;function n(a,c){let l=a.array,u=a.usage,h=l.byteLength,f=t.createBuffer();t.bindBuffer(c,f),t.bufferData(c,l,u),a.onUploadCallback();let d;if(l instanceof Float32Array)d=t.FLOAT;else if(typeof Float16Array<"u"&&l instanceof Float16Array)d=t.HALF_FLOAT;else if(l instanceof Uint16Array)a.isFloat16BufferAttribute?d=t.HALF_FLOAT:d=t.UNSIGNED_SHORT;else if(l instanceof Int16Array)d=t.SHORT;else if(l instanceof Uint32Array)d=t.UNSIGNED_INT;else if(l instanceof Int32Array)d=t.INT;else if(l instanceof Int8Array)d=t.BYTE;else if(l instanceof Uint8Array)d=t.UNSIGNED_BYTE;else if(l instanceof Uint8ClampedArray)d=t.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+l);return{buffer:f,type:d,bytesPerElement:l.BYTES_PER_ELEMENT,version:a.version,size:h}}function i(a,c,l){let u=c.array,h=c.updateRanges;if(t.bindBuffer(l,a),h.length===0)t.bufferSubData(l,0,u);else{h.sort((d,g)=>d.start-g.start);let f=0;for(let d=1;d<h.length;d++){let g=h[f],x=h[d];x.start<=g.start+g.count+1?g.count=Math.max(g.count,x.start+x.count-g.start):(++f,h[f]=x)}h.length=f+1;for(let d=0,g=h.length;d<g;d++){let x=h[d];t.bufferSubData(l,x.start*u.BYTES_PER_ELEMENT,u,x.start,x.count)}c.clearUpdateRanges()}c.onUploadCallback()}function s(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);let c=e.get(a);c&&(t.deleteBuffer(c.buffer),e.delete(a))}function o(a,c){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let u=e.get(a);(!u||u.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let l=e.get(a);if(l===void 0)e.set(a,n(a,c));else if(l.version<a.version){if(l.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(l.buffer,a,c),l.version=a.version}}return{get:s,remove:r,update:o}}var Xd=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,qd=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Yd=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Zd=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Kd=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Jd=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,jd=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,$d=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Qd=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,kd=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,ep=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,tp=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,np=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,ip=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,sp=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,rp=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,op=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,ap=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,cp=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,lp=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,hp=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,up=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,fp=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,dp=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,pp=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,mp=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,gp=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,xp=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,_p=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,bp=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,yp="gl_FragColor = linearToOutputTexel( gl_FragColor );",vp=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Mp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,Sp=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,wp=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Ep=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Tp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Ap=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Rp=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Cp=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Ip=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Pp=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Dp=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Lp=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Up=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Np=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,Fp=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,Op=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Bp=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,zp=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Vp=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Hp=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Gp=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Wp=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Xp=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,qp=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Yp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Zp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Kp=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Jp=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,jp=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,$p=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Qp=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,kp=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,e1=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,t1=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,n1=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,i1=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,s1=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,r1=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,o1=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,a1=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,c1=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,l1=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,h1=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,u1=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,f1=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,d1=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,p1=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,m1=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,g1=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,x1=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,_1=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,b1=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,y1=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,v1=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,M1=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,S1=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,w1=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,E1=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,T1=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,A1=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,R1=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,C1=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,I1=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,P1=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,D1=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,L1=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,U1=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,N1=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,F1=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,O1=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,B1=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,z1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,V1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,H1=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,G1=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,W1=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,X1=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,q1=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Y1=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Z1=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,K1=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,J1=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,j1=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,$1=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Q1=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,k1=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,em=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,tm=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,nm=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,im=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,sm=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,rm=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,om=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,am=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,cm=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,lm=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,hm=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,um=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,fm=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,dm=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,pm=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,mm=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,gm=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,xm=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,_m=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,bm=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ym=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,vm=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Mm=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Je={alphahash_fragment:Xd,alphahash_pars_fragment:qd,alphamap_fragment:Yd,alphamap_pars_fragment:Zd,alphatest_fragment:Kd,alphatest_pars_fragment:Jd,aomap_fragment:jd,aomap_pars_fragment:$d,batching_pars_vertex:Qd,batching_vertex:kd,begin_vertex:ep,beginnormal_vertex:tp,bsdfs:np,iridescence_fragment:ip,bumpmap_pars_fragment:sp,clipping_planes_fragment:rp,clipping_planes_pars_fragment:op,clipping_planes_pars_vertex:ap,clipping_planes_vertex:cp,color_fragment:lp,color_pars_fragment:hp,color_pars_vertex:up,color_vertex:fp,common:dp,cube_uv_reflection_fragment:pp,defaultnormal_vertex:mp,displacementmap_pars_vertex:gp,displacementmap_vertex:xp,emissivemap_fragment:_p,emissivemap_pars_fragment:bp,colorspace_fragment:yp,colorspace_pars_fragment:vp,envmap_fragment:Mp,envmap_common_pars_fragment:Sp,envmap_pars_fragment:wp,envmap_pars_vertex:Ep,envmap_physical_pars_fragment:Fp,envmap_vertex:Tp,fog_vertex:Ap,fog_pars_vertex:Rp,fog_fragment:Cp,fog_pars_fragment:Ip,gradientmap_pars_fragment:Pp,lightmap_pars_fragment:Dp,lights_lambert_fragment:Lp,lights_lambert_pars_fragment:Up,lights_pars_begin:Np,lights_toon_fragment:Op,lights_toon_pars_fragment:Bp,lights_phong_fragment:zp,lights_phong_pars_fragment:Vp,lights_physical_fragment:Hp,lights_physical_pars_fragment:Gp,lights_fragment_begin:Wp,lights_fragment_maps:Xp,lights_fragment_end:qp,logdepthbuf_fragment:Yp,logdepthbuf_pars_fragment:Zp,logdepthbuf_pars_vertex:Kp,logdepthbuf_vertex:Jp,map_fragment:jp,map_pars_fragment:$p,map_particle_fragment:Qp,map_particle_pars_fragment:kp,metalnessmap_fragment:e1,metalnessmap_pars_fragment:t1,morphinstance_vertex:n1,morphcolor_vertex:i1,morphnormal_vertex:s1,morphtarget_pars_vertex:r1,morphtarget_vertex:o1,normal_fragment_begin:a1,normal_fragment_maps:c1,normal_pars_fragment:l1,normal_pars_vertex:h1,normal_vertex:u1,normalmap_pars_fragment:f1,clearcoat_normal_fragment_begin:d1,clearcoat_normal_fragment_maps:p1,clearcoat_pars_fragment:m1,iridescence_pars_fragment:g1,opaque_fragment:x1,packing:_1,premultiplied_alpha_fragment:b1,project_vertex:y1,dithering_fragment:v1,dithering_pars_fragment:M1,roughnessmap_fragment:S1,roughnessmap_pars_fragment:w1,shadowmap_pars_fragment:E1,shadowmap_pars_vertex:T1,shadowmap_vertex:A1,shadowmask_pars_fragment:R1,skinbase_vertex:C1,skinning_pars_vertex:I1,skinning_vertex:P1,skinnormal_vertex:D1,specularmap_fragment:L1,specularmap_pars_fragment:U1,tonemapping_fragment:N1,tonemapping_pars_fragment:F1,transmission_fragment:O1,transmission_pars_fragment:B1,uv_pars_fragment:z1,uv_pars_vertex:V1,uv_vertex:H1,worldpos_vertex:G1,background_vert:W1,background_frag:X1,backgroundCube_vert:q1,backgroundCube_frag:Y1,cube_vert:Z1,cube_frag:K1,depth_vert:J1,depth_frag:j1,distanceRGBA_vert:$1,distanceRGBA_frag:Q1,equirect_vert:k1,equirect_frag:em,linedashed_vert:tm,linedashed_frag:nm,meshbasic_vert:im,meshbasic_frag:sm,meshlambert_vert:rm,meshlambert_frag:om,meshmatcap_vert:am,meshmatcap_frag:cm,meshnormal_vert:lm,meshnormal_frag:hm,meshphong_vert:um,meshphong_frag:fm,meshphysical_vert:dm,meshphysical_frag:pm,meshtoon_vert:mm,meshtoon_frag:gm,points_vert:xm,points_frag:_m,shadow_vert:bm,shadow_frag:ym,sprite_vert:vm,sprite_frag:Mm},ue={common:{diffuse:{value:new Ke(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new qe},alphaMap:{value:null},alphaMapTransform:{value:new qe},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new qe}},envmap:{envMap:{value:null},envMapRotation:{value:new qe},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new qe}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new qe}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new qe},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new qe},normalScale:{value:new Ve(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new qe},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new qe}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new qe}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new qe}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ke(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Ke(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new qe},alphaTest:{value:0},uvTransform:{value:new qe}},sprite:{diffuse:{value:new Ke(16777215)},opacity:{value:1},center:{value:new Ve(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new qe},alphaMap:{value:null},alphaMapTransform:{value:new qe},alphaTest:{value:0}}},Qn={basic:{uniforms:Qt([ue.common,ue.specularmap,ue.envmap,ue.aomap,ue.lightmap,ue.fog]),vertexShader:Je.meshbasic_vert,fragmentShader:Je.meshbasic_frag},lambert:{uniforms:Qt([ue.common,ue.specularmap,ue.envmap,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.fog,ue.lights,{emissive:{value:new Ke(0)}}]),vertexShader:Je.meshlambert_vert,fragmentShader:Je.meshlambert_frag},phong:{uniforms:Qt([ue.common,ue.specularmap,ue.envmap,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.fog,ue.lights,{emissive:{value:new Ke(0)},specular:{value:new Ke(1118481)},shininess:{value:30}}]),vertexShader:Je.meshphong_vert,fragmentShader:Je.meshphong_frag},standard:{uniforms:Qt([ue.common,ue.envmap,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.roughnessmap,ue.metalnessmap,ue.fog,ue.lights,{emissive:{value:new Ke(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Je.meshphysical_vert,fragmentShader:Je.meshphysical_frag},toon:{uniforms:Qt([ue.common,ue.aomap,ue.lightmap,ue.emissivemap,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.gradientmap,ue.fog,ue.lights,{emissive:{value:new Ke(0)}}]),vertexShader:Je.meshtoon_vert,fragmentShader:Je.meshtoon_frag},matcap:{uniforms:Qt([ue.common,ue.bumpmap,ue.normalmap,ue.displacementmap,ue.fog,{matcap:{value:null}}]),vertexShader:Je.meshmatcap_vert,fragmentShader:Je.meshmatcap_frag},points:{uniforms:Qt([ue.points,ue.fog]),vertexShader:Je.points_vert,fragmentShader:Je.points_frag},dashed:{uniforms:Qt([ue.common,ue.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Je.linedashed_vert,fragmentShader:Je.linedashed_frag},depth:{uniforms:Qt([ue.common,ue.displacementmap]),vertexShader:Je.depth_vert,fragmentShader:Je.depth_frag},normal:{uniforms:Qt([ue.common,ue.bumpmap,ue.normalmap,ue.displacementmap,{opacity:{value:1}}]),vertexShader:Je.meshnormal_vert,fragmentShader:Je.meshnormal_frag},sprite:{uniforms:Qt([ue.sprite,ue.fog]),vertexShader:Je.sprite_vert,fragmentShader:Je.sprite_frag},background:{uniforms:{uvTransform:{value:new qe},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Je.background_vert,fragmentShader:Je.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new qe}},vertexShader:Je.backgroundCube_vert,fragmentShader:Je.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Je.cube_vert,fragmentShader:Je.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Je.equirect_vert,fragmentShader:Je.equirect_frag},distanceRGBA:{uniforms:Qt([ue.common,ue.displacementmap,{referencePosition:{value:new U},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Je.distanceRGBA_vert,fragmentShader:Je.distanceRGBA_frag},shadow:{uniforms:Qt([ue.lights,ue.fog,{color:{value:new Ke(0)},opacity:{value:1}}]),vertexShader:Je.shadow_vert,fragmentShader:Je.shadow_frag}};Qn.physical={uniforms:Qt([Qn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new qe},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new qe},clearcoatNormalScale:{value:new Ve(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new qe},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new qe},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new qe},sheen:{value:0},sheenColor:{value:new Ke(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new qe},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new qe},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new qe},transmissionSamplerSize:{value:new Ve},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new qe},attenuationDistance:{value:0},attenuationColor:{value:new Ke(0)},specularColor:{value:new Ke(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new qe},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new qe},anisotropyVector:{value:new Ve},anisotropyMap:{value:null},anisotropyMapTransform:{value:new qe}}]),vertexShader:Je.meshphysical_vert,fragmentShader:Je.meshphysical_frag};var Qa={r:0,b:0,g:0},fs=new Sn,Sm=new ot;function wm(t,e,n,i,s,r,o){let a=new Ke(0),c=r===!0?0:1,l,u,h=null,f=0,d=null;function g(w){let _=w.isScene===!0?w.background:null;return _&&_.isTexture&&(_=(w.backgroundBlurriness>0?n:e).get(_)),_}function x(w){let _=!1,E=g(w);E===null?m(a,c):E&&E.isColor&&(m(E,1),_=!0);let T=t.xr.getEnvironmentBlendMode();T==="additive"?i.buffers.color.setClear(0,0,0,1,o):T==="alpha-blend"&&i.buffers.color.setClear(0,0,0,0,o),(t.autoClear||_)&&(i.buffers.depth.setTest(!0),i.buffers.depth.setMask(!0),i.buffers.color.setMask(!0),t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil))}function p(w,_){let E=g(_);E&&(E.isCubeTexture||E.mapping===Kr)?(u===void 0&&(u=new Ut(new zn(1,1,1),new Vn({name:"BackgroundCubeMaterial",uniforms:us(Qn.backgroundCube.uniforms),vertexShader:Qn.backgroundCube.vertexShader,fragmentShader:Qn.backgroundCube.fragmentShader,side:on,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),u.geometry.deleteAttribute("normal"),u.geometry.deleteAttribute("uv"),u.onBeforeRender=function(T,R,I){this.matrixWorld.copyPosition(I.matrixWorld)},Object.defineProperty(u.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),s.update(u)),fs.copy(_.backgroundRotation),fs.x*=-1,fs.y*=-1,fs.z*=-1,E.isCubeTexture&&E.isRenderTargetTexture===!1&&(fs.y*=-1,fs.z*=-1),u.material.uniforms.envMap.value=E,u.material.uniforms.flipEnvMap.value=E.isCubeTexture&&E.isRenderTargetTexture===!1?-1:1,u.material.uniforms.backgroundBlurriness.value=_.backgroundBlurriness,u.material.uniforms.backgroundIntensity.value=_.backgroundIntensity,u.material.uniforms.backgroundRotation.value.setFromMatrix4(Sm.makeRotationFromEuler(fs)),u.material.toneMapped=st.getTransfer(E.colorSpace)!==ht,(h!==E||f!==E.version||d!==t.toneMapping)&&(u.material.needsUpdate=!0,h=E,f=E.version,d=t.toneMapping),u.layers.enableAll(),w.unshift(u,u.geometry,u.material,0,0,null)):E&&E.isTexture&&(l===void 0&&(l=new Ut(new os(2,2),new Vn({name:"BackgroundMaterial",uniforms:us(Qn.background.uniforms),vertexShader:Qn.background.vertexShader,fragmentShader:Qn.background.fragmentShader,side:ui,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),s.update(l)),l.material.uniforms.t2D.value=E,l.material.uniforms.backgroundIntensity.value=_.backgroundIntensity,l.material.toneMapped=st.getTransfer(E.colorSpace)!==ht,E.matrixAutoUpdate===!0&&E.updateMatrix(),l.material.uniforms.uvTransform.value.copy(E.matrix),(h!==E||f!==E.version||d!==t.toneMapping)&&(l.material.needsUpdate=!0,h=E,f=E.version,d=t.toneMapping),l.layers.enableAll(),w.unshift(l,l.geometry,l.material,0,0,null))}function m(w,_){w.getRGB(Qa,vl(t)),i.buffers.color.setClear(Qa.r,Qa.g,Qa.b,_,o)}function S(){u!==void 0&&(u.geometry.dispose(),u.material.dispose(),u=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return a},setClearColor:function(w,_=1){a.set(w),c=_,m(a,c)},getClearAlpha:function(){return c},setClearAlpha:function(w){c=w,m(a,c)},render:x,addToRenderList:p,dispose:S}}function Em(t,e){let n=t.getParameter(t.MAX_VERTEX_ATTRIBS),i={},s=f(null),r=s,o=!1;function a(y,P,O,V,q){let Y=!1,X=h(V,O,P);r!==X&&(r=X,l(r.object)),Y=d(y,V,O,q),Y&&g(y,V,O,q),q!==null&&e.update(q,t.ELEMENT_ARRAY_BUFFER),(Y||o)&&(o=!1,_(y,P,O,V),q!==null&&t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,e.get(q).buffer))}function c(){return t.createVertexArray()}function l(y){return t.bindVertexArray(y)}function u(y){return t.deleteVertexArray(y)}function h(y,P,O){let V=O.wireframe===!0,q=i[y.id];q===void 0&&(q={},i[y.id]=q);let Y=q[P.id];Y===void 0&&(Y={},q[P.id]=Y);let X=Y[V];return X===void 0&&(X=f(c()),Y[V]=X),X}function f(y){let P=[],O=[],V=[];for(let q=0;q<n;q++)P[q]=0,O[q]=0,V[q]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:P,enabledAttributes:O,attributeDivisors:V,object:y,attributes:{},index:null}}function d(y,P,O,V){let q=r.attributes,Y=P.attributes,X=0,te=O.getAttributes();for(let L in te)if(te[L].location>=0){let Q=q[L],W=Y[L];if(W===void 0&&(L==="instanceMatrix"&&y.instanceMatrix&&(W=y.instanceMatrix),L==="instanceColor"&&y.instanceColor&&(W=y.instanceColor)),Q===void 0||Q.attribute!==W||W&&Q.data!==W.data)return!0;X++}return r.attributesNum!==X||r.index!==V}function g(y,P,O,V){let q={},Y=P.attributes,X=0,te=O.getAttributes();for(let L in te)if(te[L].location>=0){let Q=Y[L];Q===void 0&&(L==="instanceMatrix"&&y.instanceMatrix&&(Q=y.instanceMatrix),L==="instanceColor"&&y.instanceColor&&(Q=y.instanceColor));let W={};W.attribute=Q,Q&&Q.data&&(W.data=Q.data),q[L]=W,X++}r.attributes=q,r.attributesNum=X,r.index=V}function x(){let y=r.newAttributes;for(let P=0,O=y.length;P<O;P++)y[P]=0}function p(y){m(y,0)}function m(y,P){let O=r.newAttributes,V=r.enabledAttributes,q=r.attributeDivisors;O[y]=1,V[y]===0&&(t.enableVertexAttribArray(y),V[y]=1),q[y]!==P&&(t.vertexAttribDivisor(y,P),q[y]=P)}function S(){let y=r.newAttributes,P=r.enabledAttributes;for(let O=0,V=P.length;O<V;O++)P[O]!==y[O]&&(t.disableVertexAttribArray(O),P[O]=0)}function w(y,P,O,V,q,Y,X){X===!0?t.vertexAttribIPointer(y,P,O,q,Y):t.vertexAttribPointer(y,P,O,V,q,Y)}function _(y,P,O,V){x();let q=V.attributes,Y=O.getAttributes(),X=P.defaultAttributeValues;for(let te in Y){let L=Y[te];if(L.location>=0){let $=q[te];if($===void 0&&(te==="instanceMatrix"&&y.instanceMatrix&&($=y.instanceMatrix),te==="instanceColor"&&y.instanceColor&&($=y.instanceColor)),$!==void 0){let Q=$.normalized,W=$.itemSize,ae=e.get($);if(ae===void 0)continue;let ge=ae.buffer,we=ae.type,xe=ae.bytesPerElement,H=we===t.INT||we===t.UNSIGNED_INT||$.gpuType===ga;if($.isInterleavedBufferAttribute){let j=$.data,he=j.stride,Le=$.offset;if(j.isInstancedInterleavedBuffer){for(let _e=0;_e<L.locationSize;_e++)m(L.location+_e,j.meshPerAttribute);y.isInstancedMesh!==!0&&V._maxInstanceCount===void 0&&(V._maxInstanceCount=j.meshPerAttribute*j.count)}else for(let _e=0;_e<L.locationSize;_e++)p(L.location+_e);t.bindBuffer(t.ARRAY_BUFFER,ge);for(let _e=0;_e<L.locationSize;_e++)w(L.location+_e,W/L.locationSize,we,Q,he*xe,(Le+W/L.locationSize*_e)*xe,H)}else{if($.isInstancedBufferAttribute){for(let j=0;j<L.locationSize;j++)m(L.location+j,$.meshPerAttribute);y.isInstancedMesh!==!0&&V._maxInstanceCount===void 0&&(V._maxInstanceCount=$.meshPerAttribute*$.count)}else for(let j=0;j<L.locationSize;j++)p(L.location+j);t.bindBuffer(t.ARRAY_BUFFER,ge);for(let j=0;j<L.locationSize;j++)w(L.location+j,W/L.locationSize,we,Q,W*xe,W/L.locationSize*j*xe,H)}}else if(X!==void 0){let Q=X[te];if(Q!==void 0)switch(Q.length){case 2:t.vertexAttrib2fv(L.location,Q);break;case 3:t.vertexAttrib3fv(L.location,Q);break;case 4:t.vertexAttrib4fv(L.location,Q);break;default:t.vertexAttrib1fv(L.location,Q)}}}}S()}function E(){I();for(let y in i){let P=i[y];for(let O in P){let V=P[O];for(let q in V)u(V[q].object),delete V[q];delete P[O]}delete i[y]}}function T(y){if(i[y.id]===void 0)return;let P=i[y.id];for(let O in P){let V=P[O];for(let q in V)u(V[q].object),delete V[q];delete P[O]}delete i[y.id]}function R(y){for(let P in i){let O=i[P];if(O[y.id]===void 0)continue;let V=O[y.id];for(let q in V)u(V[q].object),delete V[q];delete O[y.id]}}function I(){M(),o=!0,r!==s&&(r=s,l(r.object))}function M(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:I,resetDefaultState:M,dispose:E,releaseStatesOfGeometry:T,releaseStatesOfProgram:R,initAttributes:x,enableAttribute:p,disableUnusedAttributes:S}}function Tm(t,e,n){let i;function s(l){i=l}function r(l,u){t.drawArrays(i,l,u),n.update(u,i,1)}function o(l,u,h){h!==0&&(t.drawArraysInstanced(i,l,u,h),n.update(u,i,h))}function a(l,u,h){if(h===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,u,0,h);let d=0;for(let g=0;g<h;g++)d+=u[g];n.update(d,i,1)}function c(l,u,h,f){if(h===0)return;let d=e.get("WEBGL_multi_draw");if(d===null)for(let g=0;g<l.length;g++)o(l[g],u[g],f[g]);else{d.multiDrawArraysInstancedWEBGL(i,l,0,u,0,f,0,h);let g=0;for(let x=0;x<h;x++)g+=u[x]*f[x];n.update(g,i,1)}}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a,this.renderMultiDrawInstances=c}function Am(t,e,n,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let R=e.get("EXT_texture_filter_anisotropic");s=t.getParameter(R.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(R){return!(R!==un&&i.convert(R)!==t.getParameter(t.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(R){let I=R===sr&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(R!==Hn&&i.convert(R)!==t.getParameter(t.IMPLEMENTATION_COLOR_READ_TYPE)&&R!==Gn&&!I)}function c(R){if(R==="highp"){if(t.getShaderPrecisionFormat(t.VERTEX_SHADER,t.HIGH_FLOAT).precision>0&&t.getShaderPrecisionFormat(t.FRAGMENT_SHADER,t.HIGH_FLOAT).precision>0)return"highp";R="mediump"}return R==="mediump"&&t.getShaderPrecisionFormat(t.VERTEX_SHADER,t.MEDIUM_FLOAT).precision>0&&t.getShaderPrecisionFormat(t.FRAGMENT_SHADER,t.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let l=n.precision!==void 0?n.precision:"highp",u=c(l);u!==l&&(console.warn("THREE.WebGLRenderer:",l,"not supported, using",u,"instead."),l=u);let h=n.logarithmicDepthBuffer===!0,f=n.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),d=t.getParameter(t.MAX_TEXTURE_IMAGE_UNITS),g=t.getParameter(t.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=t.getParameter(t.MAX_TEXTURE_SIZE),p=t.getParameter(t.MAX_CUBE_MAP_TEXTURE_SIZE),m=t.getParameter(t.MAX_VERTEX_ATTRIBS),S=t.getParameter(t.MAX_VERTEX_UNIFORM_VECTORS),w=t.getParameter(t.MAX_VARYING_VECTORS),_=t.getParameter(t.MAX_FRAGMENT_UNIFORM_VECTORS),E=g>0,T=t.getParameter(t.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:a,precision:l,logarithmicDepthBuffer:h,reversedDepthBuffer:f,maxTextures:d,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:p,maxAttributes:m,maxVertexUniforms:S,maxVaryings:w,maxFragmentUniforms:_,vertexTextures:E,maxSamples:T}}function Rm(t){let e=this,n=null,i=0,s=!1,r=!1,o=new Pn,a=new qe,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(h,f){let d=h.length!==0||f||i!==0||s;return s=f,i=h.length,d},this.beginShadows=function(){r=!0,u(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(h,f){n=u(h,f,0)},this.setState=function(h,f,d){let g=h.clippingPlanes,x=h.clipIntersection,p=h.clipShadows,m=t.get(h);if(!s||g===null||g.length===0||r&&!p)r?u(null):l();else{let S=r?0:i,w=S*4,_=m.clippingState||null;c.value=_,_=u(g,f,w,d);for(let E=0;E!==w;++E)_[E]=n[E];m.clippingState=_,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=S}};function l(){c.value!==n&&(c.value=n,c.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function u(h,f,d,g){let x=h!==null?h.length:0,p=null;if(x!==0){if(p=c.value,g!==!0||p===null){let m=d+x*4,S=f.matrixWorldInverse;a.getNormalMatrix(S),(p===null||p.length<m)&&(p=new Float32Array(m));for(let w=0,_=d;w!==x;++w,_+=4)o.copy(h[w]).applyMatrix4(S,a),o.normal.toArray(p,_),p[_+3]=o.constant}c.value=p,c.needsUpdate=!0}return e.numPlanes=x,e.numIntersection=0,p}}function Cm(t){let e=new WeakMap;function n(o,a){return a===da?o.mapping=cs:a===pa&&(o.mapping=ls),o}function i(o){if(o&&o.isTexture){let a=o.mapping;if(a===da||a===pa)if(e.has(o)){let c=e.get(o).texture;return n(c,o.mapping)}else{let c=o.image;if(c&&c.height>0){let l=new Xo(c.height);return l.fromEquirectangularTexture(t,o),e.set(o,l),o.addEventListener("dispose",s),n(l.texture,o.mapping)}else return null}}return o}function s(o){let a=o.target;a.removeEventListener("dispose",s);let c=e.get(a);c!==void 0&&(e.delete(a),c.dispose())}function r(){e=new WeakMap}return{get:i,dispose:r}}var lr=4,Bu=[.125,.215,.35,.446,.526,.582],ms=20,El=new Jn,zu=new Ke,Tl=null,Al=0,Rl=0,Cl=!1,ps=(1+Math.sqrt(5))/2,cr=1/ps,Vu=[new U(-ps,cr,0),new U(ps,cr,0),new U(-cr,0,ps),new U(cr,0,ps),new U(0,ps,-cr),new U(0,ps,cr),new U(-1,1,-1),new U(1,1,-1),new U(-1,1,1),new U(1,1,1)],Im=new U,tc=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,n=0,i=.1,s=100,r={}){let{size:o=256,position:a=Im}=r;Tl=this._renderer.getRenderTarget(),Al=this._renderer.getActiveCubeFace(),Rl=this._renderer.getActiveMipmapLevel(),Cl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(o);let c=this._allocateTargets();return c.depthBuffer=!0,this._sceneToCubeUV(e,i,s,c,a),n>0&&this._blur(c,0,0,n),this._applyPMREM(c),this._cleanup(c),c}fromEquirectangular(e,n=null){return this._fromTexture(e,n)}fromCubemap(e,n=null){return this._fromTexture(e,n)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Wu(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Gu(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(Tl,Al,Rl),this._renderer.xr.enabled=Cl,e.scissorTest=!1,ka(e,0,0,e.width,e.height)}_fromTexture(e,n){e.mapping===cs||e.mapping===ls?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Tl=this._renderer.getRenderTarget(),Al=this._renderer.getActiveCubeFace(),Rl=this._renderer.getActiveMipmapLevel(),Cl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=n||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),n=4*this._cubeSize,i={magFilter:Mn,minFilter:Mn,generateMipmaps:!1,type:sr,format:un,colorSpace:ns,depthBuffer:!1},s=Hu(e,n,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==n){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Hu(e,n,i);let{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=Pm(r)),this._blurMaterial=Dm(r,e,n)}return s}_compileMaterial(e){let n=new Ut(this._lodPlanes[0],e);this._renderer.compile(n,El)}_sceneToCubeUV(e,n,i,s,r){let c=new Kt(90,1,n,i),l=[1,-1,1,1,1,1],u=[1,1,1,-1,-1,-1],h=this._renderer,f=h.autoClear,d=h.toneMapping;h.getClearColor(zu),h.toneMapping=mi,h.autoClear=!1,h.state.buffers.depth.getReversed()&&(h.setRenderTarget(s),h.clearDepth(),h.setRenderTarget(null));let x=new Lr({name:"PMREM.Background",side:on,depthWrite:!1,depthTest:!1}),p=new Ut(new zn,x),m=!1,S=e.background;S?S.isColor&&(x.color.copy(S),e.background=null,m=!0):(x.color.copy(zu),m=!0);for(let w=0;w<6;w++){let _=w%3;_===0?(c.up.set(0,l[w],0),c.position.set(r.x,r.y,r.z),c.lookAt(r.x+u[w],r.y,r.z)):_===1?(c.up.set(0,0,l[w]),c.position.set(r.x,r.y,r.z),c.lookAt(r.x,r.y+u[w],r.z)):(c.up.set(0,l[w],0),c.position.set(r.x,r.y,r.z),c.lookAt(r.x,r.y,r.z+u[w]));let E=this._cubeSize;ka(s,_*E,w>2?E:0,E,E),h.setRenderTarget(s),m&&h.render(p,c),h.render(e,c)}p.geometry.dispose(),p.material.dispose(),h.toneMapping=d,h.autoClear=f,e.background=S}_textureToCubeUV(e,n){let i=this._renderer,s=e.mapping===cs||e.mapping===ls;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=Wu()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Gu());let r=s?this._cubemapMaterial:this._equirectMaterial,o=new Ut(this._lodPlanes[0],r),a=r.uniforms;a.envMap.value=e;let c=this._cubeSize;ka(n,0,0,3*c,2*c),i.setRenderTarget(n),i.render(o,El)}_applyPMREM(e){let n=this._renderer,i=n.autoClear;n.autoClear=!1;let s=this._lodPlanes.length;for(let r=1;r<s;r++){let o=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),a=Vu[(s-r-1)%Vu.length];this._blur(e,r-1,r,o,a)}n.autoClear=i}_blur(e,n,i,s,r){let o=this._pingPongRenderTarget;this._halfBlur(e,o,n,i,s,"latitudinal",r),this._halfBlur(o,e,i,i,s,"longitudinal",r)}_halfBlur(e,n,i,s,r,o,a){let c=this._renderer,l=this._blurMaterial;o!=="latitudinal"&&o!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let u=3,h=new Ut(this._lodPlanes[s],l),f=l.uniforms,d=this._sizeLods[i]-1,g=isFinite(r)?Math.PI/(2*d):2*Math.PI/(2*ms-1),x=r/g,p=isFinite(r)?1+Math.floor(u*x):ms;p>ms&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${p} samples when the maximum is set to ${ms}`);let m=[],S=0;for(let R=0;R<ms;++R){let I=R/x,M=Math.exp(-I*I/2);m.push(M),R===0?S+=M:R<p&&(S+=2*M)}for(let R=0;R<m.length;R++)m[R]=m[R]/S;f.envMap.value=e.texture,f.samples.value=p,f.weights.value=m,f.latitudinal.value=o==="latitudinal",a&&(f.poleAxis.value=a);let{_lodMax:w}=this;f.dTheta.value=g,f.mipInt.value=w-i;let _=this._sizeLods[s],E=3*_*(s>w-lr?s-w+lr:0),T=4*(this._cubeSize-_);ka(n,E,T,3*_,2*_),c.setRenderTarget(n),c.render(h,El)}};function Pm(t){let e=[],n=[],i=[],s=t,r=t-lr+1+Bu.length;for(let o=0;o<r;o++){let a=Math.pow(2,s);n.push(a);let c=1/a;o>t-lr?c=Bu[o-t+lr-1]:o===0&&(c=0),i.push(c);let l=1/(a-2),u=-l,h=1+l,f=[u,u,h,u,h,h,u,u,h,h,u,h],d=6,g=6,x=3,p=2,m=1,S=new Float32Array(x*g*d),w=new Float32Array(p*g*d),_=new Float32Array(m*g*d);for(let T=0;T<d;T++){let R=T%3*2/3-1,I=T>2?0:-1,M=[R,I,0,R+2/3,I,0,R+2/3,I+1,0,R,I,0,R+2/3,I+1,0,R,I+1,0];S.set(M,x*g*T),w.set(f,p*g*T);let y=[T,T,T,T,T,T];_.set(y,m*g*T)}let E=new Dn;E.setAttribute("position",new Mt(S,x)),E.setAttribute("uv",new Mt(w,p)),E.setAttribute("faceIndex",new Mt(_,m)),e.push(E),s>lr&&s--}return{lodPlanes:e,sizeLods:n,sigmas:i}}function Hu(t,e,n){let i=new Zn(t,e,n);return i.texture.mapping=Kr,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function ka(t,e,n,i,s){t.viewport.set(e,n,i,s),t.scissor.set(e,n,i,s)}function Dm(t,e,n){let i=new Float32Array(ms),s=new U(0,1,0);return new Vn({name:"SphericalGaussianBlur",defines:{n:ms,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/n,CUBEUV_MAX_MIP:`${t}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:i},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:s}},vertexShader:Vl(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:pi,depthTest:!1,depthWrite:!1})}function Gu(){return new Vn({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Vl(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:pi,depthTest:!1,depthWrite:!1})}function Wu(){return new Vn({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Vl(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:pi,depthTest:!1,depthWrite:!1})}function Vl(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function Lm(t){let e=new WeakMap,n=null;function i(a){if(a&&a.isTexture){let c=a.mapping,l=c===da||c===pa,u=c===cs||c===ls;if(l||u){let h=e.get(a),f=h!==void 0?h.texture.pmremVersion:0;if(a.isRenderTargetTexture&&a.pmremVersion!==f)return n===null&&(n=new tc(t)),h=l?n.fromEquirectangular(a,h):n.fromCubemap(a,h),h.texture.pmremVersion=a.pmremVersion,e.set(a,h),h.texture;if(h!==void 0)return h.texture;{let d=a.image;return l&&d&&d.height>0||u&&d&&s(d)?(n===null&&(n=new tc(t)),h=l?n.fromEquirectangular(a):n.fromCubemap(a),h.texture.pmremVersion=a.pmremVersion,e.set(a,h),a.addEventListener("dispose",r),h.texture):null}}}return a}function s(a){let c=0,l=6;for(let u=0;u<l;u++)a[u]!==void 0&&c++;return c===l}function r(a){let c=a.target;c.removeEventListener("dispose",r);let l=e.get(c);l!==void 0&&(e.delete(c),l.dispose())}function o(){e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:i,dispose:o}}function Um(t){let e={};function n(i){if(e[i]!==void 0)return e[i];let s;switch(i){case"WEBGL_depth_texture":s=t.getExtension("WEBGL_depth_texture")||t.getExtension("MOZ_WEBGL_depth_texture")||t.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":s=t.getExtension("EXT_texture_filter_anisotropic")||t.getExtension("MOZ_EXT_texture_filter_anisotropic")||t.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":s=t.getExtension("WEBGL_compressed_texture_s3tc")||t.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||t.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":s=t.getExtension("WEBGL_compressed_texture_pvrtc")||t.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:s=t.getExtension(i)}return e[i]=s,s}return{has:function(i){return n(i)!==null},init:function(){n("EXT_color_buffer_float"),n("WEBGL_clip_cull_distance"),n("OES_texture_float_linear"),n("EXT_color_buffer_half_float"),n("WEBGL_multisampled_render_to_texture"),n("WEBGL_render_shared_exponent")},get:function(i){let s=n(i);return s===null&&Js("THREE.WebGLRenderer: "+i+" extension not supported."),s}}}function Nm(t,e,n,i){let s={},r=new WeakMap;function o(h){let f=h.target;f.index!==null&&e.remove(f.index);for(let g in f.attributes)e.remove(f.attributes[g]);f.removeEventListener("dispose",o),delete s[f.id];let d=r.get(f);d&&(e.remove(d),r.delete(f)),i.releaseStatesOfGeometry(f),f.isInstancedBufferGeometry===!0&&delete f._maxInstanceCount,n.memory.geometries--}function a(h,f){return s[f.id]===!0||(f.addEventListener("dispose",o),s[f.id]=!0,n.memory.geometries++),f}function c(h){let f=h.attributes;for(let d in f)e.update(f[d],t.ARRAY_BUFFER)}function l(h){let f=[],d=h.index,g=h.attributes.position,x=0;if(d!==null){let S=d.array;x=d.version;for(let w=0,_=S.length;w<_;w+=3){let E=S[w+0],T=S[w+1],R=S[w+2];f.push(E,T,T,R,R,E)}}else if(g!==void 0){let S=g.array;x=g.version;for(let w=0,_=S.length/3-1;w<_;w+=3){let E=w+0,T=w+1,R=w+2;f.push(E,T,T,R,R,E)}}else return;let p=new(yl(f)?Nr:is)(f,1);p.version=x;let m=r.get(h);m&&e.remove(m),r.set(h,p)}function u(h){let f=r.get(h);if(f){let d=h.index;d!==null&&f.version<d.version&&l(h)}else l(h);return r.get(h)}return{get:a,update:c,getWireframeAttribute:u}}function Fm(t,e,n){let i;function s(f){i=f}let r,o;function a(f){r=f.type,o=f.bytesPerElement}function c(f,d){t.drawElements(i,d,r,f*o),n.update(d,i,1)}function l(f,d,g){g!==0&&(t.drawElementsInstanced(i,d,r,f*o,g),n.update(d,i,g))}function u(f,d,g){if(g===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,d,0,r,f,0,g);let p=0;for(let m=0;m<g;m++)p+=d[m];n.update(p,i,1)}function h(f,d,g,x){if(g===0)return;let p=e.get("WEBGL_multi_draw");if(p===null)for(let m=0;m<f.length;m++)l(f[m]/o,d[m],x[m]);else{p.multiDrawElementsInstancedWEBGL(i,d,0,r,f,0,x,0,g);let m=0;for(let S=0;S<g;S++)m+=d[S]*x[S];n.update(m,i,1)}}this.setMode=s,this.setIndex=a,this.render=c,this.renderInstances=l,this.renderMultiDraw=u,this.renderMultiDrawInstances=h}function Om(t){let e={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,o,a){switch(n.calls++,o){case t.TRIANGLES:n.triangles+=a*(r/3);break;case t.LINES:n.lines+=a*(r/2);break;case t.LINE_STRIP:n.lines+=a*(r-1);break;case t.LINE_LOOP:n.lines+=a*r;break;case t.POINTS:n.points+=a*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",o);break}}function s(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:e,render:n,programs:null,autoReset:!0,reset:s,update:i}}function Bm(t,e,n){let i=new WeakMap,s=new At;function r(o,a,c){let l=o.morphTargetInfluences,u=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,h=u!==void 0?u.length:0,f=i.get(a);if(f===void 0||f.count!==h){let M=function(){R.dispose(),i.delete(a),a.removeEventListener("dispose",M)};f!==void 0&&f.texture.dispose();let d=a.morphAttributes.position!==void 0,g=a.morphAttributes.normal!==void 0,x=a.morphAttributes.color!==void 0,p=a.morphAttributes.position||[],m=a.morphAttributes.normal||[],S=a.morphAttributes.color||[],w=0;d===!0&&(w=1),g===!0&&(w=2),x===!0&&(w=3);let _=a.attributes.position.count*w,E=1;_>e.maxTextureSize&&(E=Math.ceil(_/e.maxTextureSize),_=e.maxTextureSize);let T=new Float32Array(_*E*4*h),R=new Pr(T,_,E,h);R.type=Gn,R.needsUpdate=!0;let I=w*4;for(let y=0;y<h;y++){let P=p[y],O=m[y],V=S[y],q=_*E*4*y;for(let Y=0;Y<P.count;Y++){let X=Y*I;d===!0&&(s.fromBufferAttribute(P,Y),T[q+X+0]=s.x,T[q+X+1]=s.y,T[q+X+2]=s.z,T[q+X+3]=0),g===!0&&(s.fromBufferAttribute(O,Y),T[q+X+4]=s.x,T[q+X+5]=s.y,T[q+X+6]=s.z,T[q+X+7]=0),x===!0&&(s.fromBufferAttribute(V,Y),T[q+X+8]=s.x,T[q+X+9]=s.y,T[q+X+10]=s.z,T[q+X+11]=V.itemSize===4?s.w:1)}}f={count:h,texture:R,size:new Ve(_,E)},i.set(a,f),a.addEventListener("dispose",M)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)c.getUniforms().setValue(t,"morphTexture",o.morphTexture,n);else{let d=0;for(let x=0;x<l.length;x++)d+=l[x];let g=a.morphTargetsRelative?1:1-d;c.getUniforms().setValue(t,"morphTargetBaseInfluence",g),c.getUniforms().setValue(t,"morphTargetInfluences",l)}c.getUniforms().setValue(t,"morphTargetsTexture",f.texture,n),c.getUniforms().setValue(t,"morphTargetsTextureSize",f.size)}return{update:r}}function zm(t,e,n,i){let s=new WeakMap;function r(c){let l=i.render.frame,u=c.geometry,h=e.get(c,u);if(s.get(h)!==l&&(e.update(h),s.set(h,l)),c.isInstancedMesh&&(c.hasEventListener("dispose",a)===!1&&c.addEventListener("dispose",a),s.get(c)!==l&&(n.update(c.instanceMatrix,t.ARRAY_BUFFER),c.instanceColor!==null&&n.update(c.instanceColor,t.ARRAY_BUFFER),s.set(c,l))),c.isSkinnedMesh){let f=c.skeleton;s.get(f)!==l&&(f.update(),s.set(f,l))}return h}function o(){s=new WeakMap}function a(c){let l=c.target;l.removeEventListener("dispose",a),n.remove(l.instanceMatrix),l.instanceColor!==null&&n.remove(l.instanceColor)}return{update:r,dispose:o}}var lf=new rn,Xu=new zr(1,1),hf=new Pr,uf=new Go,ff=new Or,qu=[],Yu=[],Zu=new Float32Array(16),Ku=new Float32Array(9),Ju=new Float32Array(4);function ur(t,e,n){let i=t[0];if(i<=0||i>0)return t;let s=e*n,r=qu[s];if(r===void 0&&(r=new Float32Array(s),qu[s]=r),e!==0){i.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=n,t[o].toArray(r,a)}return r}function Nt(t,e){if(t.length!==e.length)return!1;for(let n=0,i=t.length;n<i;n++)if(t[n]!==e[n])return!1;return!0}function Ft(t,e){for(let n=0,i=e.length;n<i;n++)t[n]=e[n]}function ic(t,e){let n=Yu[e];n===void 0&&(n=new Int32Array(e),Yu[e]=n);for(let i=0;i!==e;++i)n[i]=t.allocateTextureUnit();return n}function Vm(t,e){let n=this.cache;n[0]!==e&&(t.uniform1f(this.addr,e),n[0]=e)}function Hm(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y)&&(t.uniform2f(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y);else{if(Nt(n,e))return;t.uniform2fv(this.addr,e),Ft(n,e)}}function Gm(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)&&(t.uniform3f(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z);else if(e.r!==void 0)(n[0]!==e.r||n[1]!==e.g||n[2]!==e.b)&&(t.uniform3f(this.addr,e.r,e.g,e.b),n[0]=e.r,n[1]=e.g,n[2]=e.b);else{if(Nt(n,e))return;t.uniform3fv(this.addr,e),Ft(n,e)}}function Wm(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)&&(t.uniform4f(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w);else{if(Nt(n,e))return;t.uniform4fv(this.addr,e),Ft(n,e)}}function Xm(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(Nt(n,e))return;t.uniformMatrix2fv(this.addr,!1,e),Ft(n,e)}else{if(Nt(n,i))return;Ju.set(i),t.uniformMatrix2fv(this.addr,!1,Ju),Ft(n,i)}}function qm(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(Nt(n,e))return;t.uniformMatrix3fv(this.addr,!1,e),Ft(n,e)}else{if(Nt(n,i))return;Ku.set(i),t.uniformMatrix3fv(this.addr,!1,Ku),Ft(n,i)}}function Ym(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(Nt(n,e))return;t.uniformMatrix4fv(this.addr,!1,e),Ft(n,e)}else{if(Nt(n,i))return;Zu.set(i),t.uniformMatrix4fv(this.addr,!1,Zu),Ft(n,i)}}function Zm(t,e){let n=this.cache;n[0]!==e&&(t.uniform1i(this.addr,e),n[0]=e)}function Km(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y)&&(t.uniform2i(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y);else{if(Nt(n,e))return;t.uniform2iv(this.addr,e),Ft(n,e)}}function Jm(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)&&(t.uniform3i(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z);else{if(Nt(n,e))return;t.uniform3iv(this.addr,e),Ft(n,e)}}function jm(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)&&(t.uniform4i(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w);else{if(Nt(n,e))return;t.uniform4iv(this.addr,e),Ft(n,e)}}function $m(t,e){let n=this.cache;n[0]!==e&&(t.uniform1ui(this.addr,e),n[0]=e)}function Qm(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y)&&(t.uniform2ui(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y);else{if(Nt(n,e))return;t.uniform2uiv(this.addr,e),Ft(n,e)}}function km(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)&&(t.uniform3ui(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z);else{if(Nt(n,e))return;t.uniform3uiv(this.addr,e),Ft(n,e)}}function e0(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)&&(t.uniform4ui(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w);else{if(Nt(n,e))return;t.uniform4uiv(this.addr,e),Ft(n,e)}}function t0(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s);let r;this.type===t.SAMPLER_2D_SHADOW?(Xu.compareFunction=xl,r=Xu):r=lf,n.setTexture2D(e||r,s)}function n0(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s),n.setTexture3D(e||uf,s)}function i0(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s),n.setTextureCube(e||ff,s)}function s0(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s),n.setTexture2DArray(e||hf,s)}function r0(t){switch(t){case 5126:return Vm;case 35664:return Hm;case 35665:return Gm;case 35666:return Wm;case 35674:return Xm;case 35675:return qm;case 35676:return Ym;case 5124:case 35670:return Zm;case 35667:case 35671:return Km;case 35668:case 35672:return Jm;case 35669:case 35673:return jm;case 5125:return $m;case 36294:return Qm;case 36295:return km;case 36296:return e0;case 35678:case 36198:case 36298:case 36306:case 35682:return t0;case 35679:case 36299:case 36307:return n0;case 35680:case 36300:case 36308:case 36293:return i0;case 36289:case 36303:case 36311:case 36292:return s0}}function o0(t,e){t.uniform1fv(this.addr,e)}function a0(t,e){let n=ur(e,this.size,2);t.uniform2fv(this.addr,n)}function c0(t,e){let n=ur(e,this.size,3);t.uniform3fv(this.addr,n)}function l0(t,e){let n=ur(e,this.size,4);t.uniform4fv(this.addr,n)}function h0(t,e){let n=ur(e,this.size,4);t.uniformMatrix2fv(this.addr,!1,n)}function u0(t,e){let n=ur(e,this.size,9);t.uniformMatrix3fv(this.addr,!1,n)}function f0(t,e){let n=ur(e,this.size,16);t.uniformMatrix4fv(this.addr,!1,n)}function d0(t,e){t.uniform1iv(this.addr,e)}function p0(t,e){t.uniform2iv(this.addr,e)}function m0(t,e){t.uniform3iv(this.addr,e)}function g0(t,e){t.uniform4iv(this.addr,e)}function x0(t,e){t.uniform1uiv(this.addr,e)}function _0(t,e){t.uniform2uiv(this.addr,e)}function b0(t,e){t.uniform3uiv(this.addr,e)}function y0(t,e){t.uniform4uiv(this.addr,e)}function v0(t,e,n){let i=this.cache,s=e.length,r=ic(n,s);Nt(i,r)||(t.uniform1iv(this.addr,r),Ft(i,r));for(let o=0;o!==s;++o)n.setTexture2D(e[o]||lf,r[o])}function M0(t,e,n){let i=this.cache,s=e.length,r=ic(n,s);Nt(i,r)||(t.uniform1iv(this.addr,r),Ft(i,r));for(let o=0;o!==s;++o)n.setTexture3D(e[o]||uf,r[o])}function S0(t,e,n){let i=this.cache,s=e.length,r=ic(n,s);Nt(i,r)||(t.uniform1iv(this.addr,r),Ft(i,r));for(let o=0;o!==s;++o)n.setTextureCube(e[o]||ff,r[o])}function w0(t,e,n){let i=this.cache,s=e.length,r=ic(n,s);Nt(i,r)||(t.uniform1iv(this.addr,r),Ft(i,r));for(let o=0;o!==s;++o)n.setTexture2DArray(e[o]||hf,r[o])}function E0(t){switch(t){case 5126:return o0;case 35664:return a0;case 35665:return c0;case 35666:return l0;case 35674:return h0;case 35675:return u0;case 35676:return f0;case 5124:case 35670:return d0;case 35667:case 35671:return p0;case 35668:case 35672:return m0;case 35669:case 35673:return g0;case 5125:return x0;case 36294:return _0;case 36295:return b0;case 36296:return y0;case 35678:case 36198:case 36298:case 36306:case 35682:return v0;case 35679:case 36299:case 36307:return M0;case 35680:case 36300:case 36308:case 36293:return S0;case 36289:case 36303:case 36311:case 36292:return w0}}var Pl=class{constructor(e,n,i){this.id=e,this.addr=i,this.cache=[],this.type=n.type,this.setValue=r0(n.type)}},Dl=class{constructor(e,n,i){this.id=e,this.addr=i,this.cache=[],this.type=n.type,this.size=n.size,this.setValue=E0(n.type)}},Ll=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,n,i){let s=this.seq;for(let r=0,o=s.length;r!==o;++r){let a=s[r];a.setValue(e,n[a.id],i)}}},Il=/(\w+)(\])?(\[|\.)?/g;function ju(t,e){t.seq.push(e),t.map[e.id]=e}function T0(t,e,n){let i=t.name,s=i.length;for(Il.lastIndex=0;;){let r=Il.exec(i),o=Il.lastIndex,a=r[1],c=r[2]==="]",l=r[3];if(c&&(a=a|0),l===void 0||l==="["&&o+2===s){ju(n,l===void 0?new Pl(a,t,e):new Dl(a,t,e));break}else{let h=n.map[a];h===void 0&&(h=new Ll(a),ju(n,h)),n=h}}}var hr=class{constructor(e,n){this.seq=[],this.map={};let i=e.getProgramParameter(n,e.ACTIVE_UNIFORMS);for(let s=0;s<i;++s){let r=e.getActiveUniform(n,s),o=e.getUniformLocation(n,r.name);T0(r,o,this)}}setValue(e,n,i,s){let r=this.map[n];r!==void 0&&r.setValue(e,i,s)}setOptional(e,n,i){let s=n[i];s!==void 0&&this.setValue(e,i,s)}static upload(e,n,i,s){for(let r=0,o=n.length;r!==o;++r){let a=n[r],c=i[a.id];c.needsUpdate!==!1&&a.setValue(e,c.value,s)}}static seqWithValue(e,n){let i=[];for(let s=0,r=e.length;s!==r;++s){let o=e[s];o.id in n&&i.push(o)}return i}};function $u(t,e,n){let i=t.createShader(e);return t.shaderSource(i,n),t.compileShader(i),i}var A0=37297,R0=0;function C0(t,e){let n=t.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,n.length);for(let o=s;o<r;o++){let a=o+1;i.push(`${a===e?">":" "} ${a}: ${n[o]}`)}return i.join(`
`)}var Qu=new qe;function I0(t){st._getMatrix(Qu,st.workingColorSpace,t);let e=`mat3( ${Qu.elements.map(n=>n.toFixed(4))} )`;switch(st.getTransfer(t)){case Rr:return[e,"LinearTransferOETF"];case ht:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",t),[e,"LinearTransferOETF"]}}function ku(t,e,n){let i=t.getShaderParameter(e,t.COMPILE_STATUS),r=(t.getShaderInfoLog(e)||"").trim();if(i&&r==="")return"";let o=/ERROR: 0:(\d+)/.exec(r);if(o){let a=parseInt(o[1]);return n.toUpperCase()+`

`+r+`

`+C0(t.getShaderSource(e),a)}else return r}function P0(t,e){let n=I0(e);return[`vec4 ${t}( vec4 value ) {`,`	return ${n[1]}( vec4( value.rgb * ${n[0]}, value.a ) );`,"}"].join(`
`)}function D0(t,e){let n;switch(e){case gu:n="Linear";break;case xu:n="Reinhard";break;case _u:n="Cineon";break;case bu:n="ACESFilmic";break;case vu:n="AgX";break;case Mu:n="Neutral";break;case yu:n="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),n="Linear"}return"vec3 "+t+"( vec3 color ) { return "+n+"ToneMapping( color ); }"}var ec=new U;function L0(){st.getLuminanceCoefficients(ec);let t=ec.x.toFixed(4),e=ec.y.toFixed(4),n=ec.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${t}, ${e}, ${n} );`,"	return dot( weights, rgb );","}"].join(`
`)}function U0(t){return[t.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",t.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(kr).join(`
`)}function N0(t){let e=[];for(let n in t){let i=t[n];i!==!1&&e.push("#define "+n+" "+i)}return e.join(`
`)}function F0(t,e){let n={},i=t.getProgramParameter(e,t.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=t.getActiveAttrib(e,s),o=r.name,a=1;r.type===t.FLOAT_MAT2&&(a=2),r.type===t.FLOAT_MAT3&&(a=3),r.type===t.FLOAT_MAT4&&(a=4),n[o]={type:r.type,location:t.getAttribLocation(e,o),locationSize:a}}return n}function kr(t){return t!==""}function ef(t,e){let n=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return t.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function tf(t,e){return t.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var O0=/^[ \t]*#include +<([\w\d./]+)>/gm;function Ul(t){return t.replace(O0,z0)}var B0=new Map;function z0(t,e){let n=Je[e];if(n===void 0){let i=B0.get(e);if(i!==void 0)n=Je[i],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i);else throw new Error("Can not resolve #include <"+e+">")}return Ul(n)}var V0=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function nf(t){return t.replace(V0,H0)}function H0(t,e,n,i){let s="";for(let r=parseInt(e);r<parseInt(n);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function sf(t){let e=`precision ${t.precision} float;
	precision ${t.precision} int;
	precision ${t.precision} sampler2D;
	precision ${t.precision} samplerCube;
	precision ${t.precision} sampler3D;
	precision ${t.precision} sampler2DArray;
	precision ${t.precision} sampler2DShadow;
	precision ${t.precision} samplerCubeShadow;
	precision ${t.precision} sampler2DArrayShadow;
	precision ${t.precision} isampler2D;
	precision ${t.precision} isampler3D;
	precision ${t.precision} isamplerCube;
	precision ${t.precision} isampler2DArray;
	precision ${t.precision} usampler2D;
	precision ${t.precision} usampler3D;
	precision ${t.precision} usamplerCube;
	precision ${t.precision} usampler2DArray;
	`;return t.precision==="highp"?e+=`
#define HIGH_PRECISION`:t.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:t.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function G0(t){let e="SHADOWMAP_TYPE_BASIC";return t.shadowMapType===il?e="SHADOWMAP_TYPE_PCF":t.shadowMapType===ra?e="SHADOWMAP_TYPE_PCF_SOFT":t.shadowMapType===jn&&(e="SHADOWMAP_TYPE_VSM"),e}function W0(t){let e="ENVMAP_TYPE_CUBE";if(t.envMap)switch(t.envMapMode){case cs:case ls:e="ENVMAP_TYPE_CUBE";break;case Kr:e="ENVMAP_TYPE_CUBE_UV";break}return e}function X0(t){let e="ENVMAP_MODE_REFLECTION";return t.envMap&&t.envMapMode===ls&&(e="ENVMAP_MODE_REFRACTION"),e}function q0(t){let e="ENVMAP_BLENDING_NONE";if(t.envMap)switch(t.combine){case al:e="ENVMAP_BLENDING_MULTIPLY";break;case pu:e="ENVMAP_BLENDING_MIX";break;case mu:e="ENVMAP_BLENDING_ADD";break}return e}function Y0(t){let e=t.envMapCubeUVHeight;if(e===null)return null;let n=Math.log2(e)-2,i=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,n),112)),texelHeight:i,maxMip:n}}function Z0(t,e,n,i){let s=t.getContext(),r=n.defines,o=n.vertexShader,a=n.fragmentShader,c=G0(n),l=W0(n),u=X0(n),h=q0(n),f=Y0(n),d=U0(n),g=N0(r),x=s.createProgram(),p,m,S=n.glslVersion?"#version "+n.glslVersion+`
`:"";n.isRawShaderMaterial?(p=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,g].filter(kr).join(`
`),p.length>0&&(p+=`
`),m=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,g].filter(kr).join(`
`),m.length>0&&(m+=`
`)):(p=[sf(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,g,n.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",n.batching?"#define USE_BATCHING":"",n.batchingColor?"#define USE_BATCHING_COLOR":"",n.instancing?"#define USE_INSTANCING":"",n.instancingColor?"#define USE_INSTANCING_COLOR":"",n.instancingMorph?"#define USE_INSTANCING_MORPH":"",n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.map?"#define USE_MAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+u:"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.displacementMap?"#define USE_DISPLACEMENTMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.mapUv?"#define MAP_UV "+n.mapUv:"",n.alphaMapUv?"#define ALPHAMAP_UV "+n.alphaMapUv:"",n.lightMapUv?"#define LIGHTMAP_UV "+n.lightMapUv:"",n.aoMapUv?"#define AOMAP_UV "+n.aoMapUv:"",n.emissiveMapUv?"#define EMISSIVEMAP_UV "+n.emissiveMapUv:"",n.bumpMapUv?"#define BUMPMAP_UV "+n.bumpMapUv:"",n.normalMapUv?"#define NORMALMAP_UV "+n.normalMapUv:"",n.displacementMapUv?"#define DISPLACEMENTMAP_UV "+n.displacementMapUv:"",n.metalnessMapUv?"#define METALNESSMAP_UV "+n.metalnessMapUv:"",n.roughnessMapUv?"#define ROUGHNESSMAP_UV "+n.roughnessMapUv:"",n.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+n.anisotropyMapUv:"",n.clearcoatMapUv?"#define CLEARCOATMAP_UV "+n.clearcoatMapUv:"",n.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+n.clearcoatNormalMapUv:"",n.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+n.clearcoatRoughnessMapUv:"",n.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+n.iridescenceMapUv:"",n.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+n.iridescenceThicknessMapUv:"",n.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+n.sheenColorMapUv:"",n.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+n.sheenRoughnessMapUv:"",n.specularMapUv?"#define SPECULARMAP_UV "+n.specularMapUv:"",n.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+n.specularColorMapUv:"",n.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+n.specularIntensityMapUv:"",n.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+n.transmissionMapUv:"",n.thicknessMapUv?"#define THICKNESSMAP_UV "+n.thicknessMapUv:"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.flatShading?"#define FLAT_SHADED":"",n.skinning?"#define USE_SKINNING":"",n.morphTargets?"#define USE_MORPHTARGETS":"",n.morphNormals&&n.flatShading===!1?"#define USE_MORPHNORMALS":"",n.morphColors?"#define USE_MORPHCOLORS":"",n.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+n.morphTextureStride:"",n.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+n.morphTargetsCount:"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+c:"",n.sizeAttenuation?"#define USE_SIZEATTENUATION":"",n.numLightProbes>0?"#define USE_LIGHT_PROBES":"",n.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",n.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(kr).join(`
`),m=[sf(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,g,n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",n.map?"#define USE_MAP":"",n.matcap?"#define USE_MATCAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+l:"",n.envMap?"#define "+u:"",n.envMap?"#define "+h:"",f?"#define CUBEUV_TEXEL_WIDTH "+f.texelWidth:"",f?"#define CUBEUV_TEXEL_HEIGHT "+f.texelHeight:"",f?"#define CUBEUV_MAX_MIP "+f.maxMip+".0":"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoat?"#define USE_CLEARCOAT":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.dispersion?"#define USE_DISPERSION":"",n.iridescence?"#define USE_IRIDESCENCE":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaTest?"#define USE_ALPHATEST":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.sheen?"#define USE_SHEEN":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors||n.instancingColor||n.batchingColor?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.gradientMap?"#define USE_GRADIENTMAP":"",n.flatShading?"#define FLAT_SHADED":"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+c:"",n.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",n.numLightProbes>0?"#define USE_LIGHT_PROBES":"",n.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",n.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",n.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",n.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",n.toneMapping!==mi?"#define TONE_MAPPING":"",n.toneMapping!==mi?Je.tonemapping_pars_fragment:"",n.toneMapping!==mi?D0("toneMapping",n.toneMapping):"",n.dithering?"#define DITHERING":"",n.opaque?"#define OPAQUE":"",Je.colorspace_pars_fragment,P0("linearToOutputTexel",n.outputColorSpace),L0(),n.useDepthPacking?"#define DEPTH_PACKING "+n.depthPacking:"",`
`].filter(kr).join(`
`)),o=Ul(o),o=ef(o,n),o=tf(o,n),a=Ul(a),a=ef(a,n),a=tf(a,n),o=nf(o),a=nf(a),n.isRawShaderMaterial!==!0&&(S=`#version 300 es
`,p=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+p,m=["#define varying in",n.glslVersion===_l?"":"layout(location = 0) out highp vec4 pc_fragColor;",n.glslVersion===_l?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let w=S+p+o,_=S+m+a,E=$u(s,s.VERTEX_SHADER,w),T=$u(s,s.FRAGMENT_SHADER,_);s.attachShader(x,E),s.attachShader(x,T),n.index0AttributeName!==void 0?s.bindAttribLocation(x,0,n.index0AttributeName):n.morphTargets===!0&&s.bindAttribLocation(x,0,"position"),s.linkProgram(x);function R(P){if(t.debug.checkShaderErrors){let O=s.getProgramInfoLog(x)||"",V=s.getShaderInfoLog(E)||"",q=s.getShaderInfoLog(T)||"",Y=O.trim(),X=V.trim(),te=q.trim(),L=!0,$=!0;if(s.getProgramParameter(x,s.LINK_STATUS)===!1)if(L=!1,typeof t.debug.onShaderError=="function")t.debug.onShaderError(s,x,E,T);else{let Q=ku(s,E,"vertex"),W=ku(s,T,"fragment");console.error("THREE.WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(x,s.VALIDATE_STATUS)+`

Material Name: `+P.name+`
Material Type: `+P.type+`

Program Info Log: `+Y+`
`+Q+`
`+W)}else Y!==""?console.warn("THREE.WebGLProgram: Program Info Log:",Y):(X===""||te==="")&&($=!1);$&&(P.diagnostics={runnable:L,programLog:Y,vertexShader:{log:X,prefix:p},fragmentShader:{log:te,prefix:m}})}s.deleteShader(E),s.deleteShader(T),I=new hr(s,x),M=F0(s,x)}let I;this.getUniforms=function(){return I===void 0&&R(this),I};let M;this.getAttributes=function(){return M===void 0&&R(this),M};let y=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return y===!1&&(y=s.getProgramParameter(x,A0)),y},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(x),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=R0++,this.cacheKey=e,this.usedTimes=1,this.program=x,this.vertexShader=E,this.fragmentShader=T,this}var K0=0,Nl=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let n=e.vertexShader,i=e.fragmentShader,s=this._getShaderStage(n),r=this._getShaderStage(i),o=this._getShaderCacheForMaterial(e);return o.has(s)===!1&&(o.add(s),s.usedTimes++),o.has(r)===!1&&(o.add(r),r.usedTimes++),this}remove(e){let n=this.materialCache.get(e);for(let i of n)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let n=this.materialCache,i=n.get(e);return i===void 0&&(i=new Set,n.set(e,i)),i}_getShaderStage(e){let n=this.shaderCache,i=n.get(e);return i===void 0&&(i=new Fl(e),n.set(e,i)),i}},Fl=class{constructor(e){this.id=K0++,this.code=e,this.usedTimes=0}};function J0(t,e,n,i,s,r,o){let a=new Dr,c=new Nl,l=new Set,u=[],h=s.logarithmicDepthBuffer,f=s.vertexTextures,d=s.precision,g={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function x(M){return l.add(M),M===0?"uv":`uv${M}`}function p(M,y,P,O,V){let q=O.fog,Y=V.geometry,X=M.isMeshStandardMaterial?O.environment:null,te=(M.isMeshStandardMaterial?n:e).get(M.envMap||X),L=te&&te.mapping===Kr?te.image.height:null,$=g[M.type];M.precision!==null&&(d=s.getMaxPrecision(M.precision),d!==M.precision&&console.warn("THREE.WebGLProgram.getParameters:",M.precision,"not supported, using",d,"instead."));let Q=Y.morphAttributes.position||Y.morphAttributes.normal||Y.morphAttributes.color,W=Q!==void 0?Q.length:0,ae=0;Y.morphAttributes.position!==void 0&&(ae=1),Y.morphAttributes.normal!==void 0&&(ae=2),Y.morphAttributes.color!==void 0&&(ae=3);let ge,we,xe,H;if($){let ct=Qn[$];ge=ct.vertexShader,we=ct.fragmentShader}else ge=M.vertexShader,we=M.fragmentShader,c.update(M),xe=c.getVertexShaderID(M),H=c.getFragmentShaderID(M);let j=t.getRenderTarget(),he=t.state.buffers.depth.getReversed(),Le=V.isInstancedMesh===!0,_e=V.isBatchedMesh===!0,We=!!M.map,je=!!M.matcap,C=!!te,it=!!M.aoMap,Fe=!!M.lightMap,Pe=!!M.bumpMap,Me=!!M.normalMap,gt=!!M.displacementMap,Te=!!M.emissiveMap,Ze=!!M.metalnessMap,zt=!!M.roughnessMap,Dt=M.anisotropy>0,A=M.clearcoat>0,b=M.dispersion>0,B=M.iridescence>0,J=M.sheen>0,ee=M.transmission>0,Z=Dt&&!!M.anisotropyMap,Ie=A&&!!M.clearcoatMap,ce=A&&!!M.clearcoatNormalMap,Ae=A&&!!M.clearcoatRoughnessMap,Re=B&&!!M.iridescenceMap,re=B&&!!M.iridescenceThicknessMap,me=J&&!!M.sheenColorMap,ze=J&&!!M.sheenRoughnessMap,Ce=!!M.specularMap,de=!!M.specularColorMap,Ye=!!M.specularIntensityMap,D=ee&&!!M.transmissionMap,oe=ee&&!!M.thicknessMap,le=!!M.gradientMap,ye=!!M.alphaMap,ie=M.alphaTest>0,k=!!M.alphaHash,Ee=!!M.extensions,Xe=mi;M.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(Xe=t.toneMapping);let xt={shaderID:$,shaderType:M.type,shaderName:M.name,vertexShader:ge,fragmentShader:we,defines:M.defines,customVertexShaderID:xe,customFragmentShaderID:H,isRawShaderMaterial:M.isRawShaderMaterial===!0,glslVersion:M.glslVersion,precision:d,batching:_e,batchingColor:_e&&V._colorsTexture!==null,instancing:Le,instancingColor:Le&&V.instanceColor!==null,instancingMorph:Le&&V.morphTexture!==null,supportsVertexTextures:f,outputColorSpace:j===null?t.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:ns,alphaToCoverage:!!M.alphaToCoverage,map:We,matcap:je,envMap:C,envMapMode:C&&te.mapping,envMapCubeUVHeight:L,aoMap:it,lightMap:Fe,bumpMap:Pe,normalMap:Me,displacementMap:f&&gt,emissiveMap:Te,normalMapObjectSpace:Me&&M.normalMapType===Eu,normalMapTangentSpace:Me&&M.normalMapType===gl,metalnessMap:Ze,roughnessMap:zt,anisotropy:Dt,anisotropyMap:Z,clearcoat:A,clearcoatMap:Ie,clearcoatNormalMap:ce,clearcoatRoughnessMap:Ae,dispersion:b,iridescence:B,iridescenceMap:Re,iridescenceThicknessMap:re,sheen:J,sheenColorMap:me,sheenRoughnessMap:ze,specularMap:Ce,specularColorMap:de,specularIntensityMap:Ye,transmission:ee,transmissionMap:D,thicknessMap:oe,gradientMap:le,opaque:M.transparent===!1&&M.blending===ki&&M.alphaToCoverage===!1,alphaMap:ye,alphaTest:ie,alphaHash:k,combine:M.combine,mapUv:We&&x(M.map.channel),aoMapUv:it&&x(M.aoMap.channel),lightMapUv:Fe&&x(M.lightMap.channel),bumpMapUv:Pe&&x(M.bumpMap.channel),normalMapUv:Me&&x(M.normalMap.channel),displacementMapUv:gt&&x(M.displacementMap.channel),emissiveMapUv:Te&&x(M.emissiveMap.channel),metalnessMapUv:Ze&&x(M.metalnessMap.channel),roughnessMapUv:zt&&x(M.roughnessMap.channel),anisotropyMapUv:Z&&x(M.anisotropyMap.channel),clearcoatMapUv:Ie&&x(M.clearcoatMap.channel),clearcoatNormalMapUv:ce&&x(M.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Ae&&x(M.clearcoatRoughnessMap.channel),iridescenceMapUv:Re&&x(M.iridescenceMap.channel),iridescenceThicknessMapUv:re&&x(M.iridescenceThicknessMap.channel),sheenColorMapUv:me&&x(M.sheenColorMap.channel),sheenRoughnessMapUv:ze&&x(M.sheenRoughnessMap.channel),specularMapUv:Ce&&x(M.specularMap.channel),specularColorMapUv:de&&x(M.specularColorMap.channel),specularIntensityMapUv:Ye&&x(M.specularIntensityMap.channel),transmissionMapUv:D&&x(M.transmissionMap.channel),thicknessMapUv:oe&&x(M.thicknessMap.channel),alphaMapUv:ye&&x(M.alphaMap.channel),vertexTangents:!!Y.attributes.tangent&&(Me||Dt),vertexColors:M.vertexColors,vertexAlphas:M.vertexColors===!0&&!!Y.attributes.color&&Y.attributes.color.itemSize===4,pointsUvs:V.isPoints===!0&&!!Y.attributes.uv&&(We||ye),fog:!!q,useFog:M.fog===!0,fogExp2:!!q&&q.isFogExp2,flatShading:M.flatShading===!0&&M.wireframe===!1,sizeAttenuation:M.sizeAttenuation===!0,logarithmicDepthBuffer:h,reversedDepthBuffer:he,skinning:V.isSkinnedMesh===!0,morphTargets:Y.morphAttributes.position!==void 0,morphNormals:Y.morphAttributes.normal!==void 0,morphColors:Y.morphAttributes.color!==void 0,morphTargetsCount:W,morphTextureStride:ae,numDirLights:y.directional.length,numPointLights:y.point.length,numSpotLights:y.spot.length,numSpotLightMaps:y.spotLightMap.length,numRectAreaLights:y.rectArea.length,numHemiLights:y.hemi.length,numDirLightShadows:y.directionalShadowMap.length,numPointLightShadows:y.pointShadowMap.length,numSpotLightShadows:y.spotShadowMap.length,numSpotLightShadowsWithMaps:y.numSpotLightShadowsWithMaps,numLightProbes:y.numLightProbes,numClippingPlanes:o.numPlanes,numClipIntersection:o.numIntersection,dithering:M.dithering,shadowMapEnabled:t.shadowMap.enabled&&P.length>0,shadowMapType:t.shadowMap.type,toneMapping:Xe,decodeVideoTexture:We&&M.map.isVideoTexture===!0&&st.getTransfer(M.map.colorSpace)===ht,decodeVideoTextureEmissive:Te&&M.emissiveMap.isVideoTexture===!0&&st.getTransfer(M.emissiveMap.colorSpace)===ht,premultipliedAlpha:M.premultipliedAlpha,doubleSided:M.side===Ln,flipSided:M.side===on,useDepthPacking:M.depthPacking>=0,depthPacking:M.depthPacking||0,index0AttributeName:M.index0AttributeName,extensionClipCullDistance:Ee&&M.extensions.clipCullDistance===!0&&i.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ee&&M.extensions.multiDraw===!0||_e)&&i.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:i.has("KHR_parallel_shader_compile"),customProgramCacheKey:M.customProgramCacheKey()};return xt.vertexUv1s=l.has(1),xt.vertexUv2s=l.has(2),xt.vertexUv3s=l.has(3),l.clear(),xt}function m(M){let y=[];if(M.shaderID?y.push(M.shaderID):(y.push(M.customVertexShaderID),y.push(M.customFragmentShaderID)),M.defines!==void 0)for(let P in M.defines)y.push(P),y.push(M.defines[P]);return M.isRawShaderMaterial===!1&&(S(y,M),w(y,M),y.push(t.outputColorSpace)),y.push(M.customProgramCacheKey),y.join()}function S(M,y){M.push(y.precision),M.push(y.outputColorSpace),M.push(y.envMapMode),M.push(y.envMapCubeUVHeight),M.push(y.mapUv),M.push(y.alphaMapUv),M.push(y.lightMapUv),M.push(y.aoMapUv),M.push(y.bumpMapUv),M.push(y.normalMapUv),M.push(y.displacementMapUv),M.push(y.emissiveMapUv),M.push(y.metalnessMapUv),M.push(y.roughnessMapUv),M.push(y.anisotropyMapUv),M.push(y.clearcoatMapUv),M.push(y.clearcoatNormalMapUv),M.push(y.clearcoatRoughnessMapUv),M.push(y.iridescenceMapUv),M.push(y.iridescenceThicknessMapUv),M.push(y.sheenColorMapUv),M.push(y.sheenRoughnessMapUv),M.push(y.specularMapUv),M.push(y.specularColorMapUv),M.push(y.specularIntensityMapUv),M.push(y.transmissionMapUv),M.push(y.thicknessMapUv),M.push(y.combine),M.push(y.fogExp2),M.push(y.sizeAttenuation),M.push(y.morphTargetsCount),M.push(y.morphAttributeCount),M.push(y.numDirLights),M.push(y.numPointLights),M.push(y.numSpotLights),M.push(y.numSpotLightMaps),M.push(y.numHemiLights),M.push(y.numRectAreaLights),M.push(y.numDirLightShadows),M.push(y.numPointLightShadows),M.push(y.numSpotLightShadows),M.push(y.numSpotLightShadowsWithMaps),M.push(y.numLightProbes),M.push(y.shadowMapType),M.push(y.toneMapping),M.push(y.numClippingPlanes),M.push(y.numClipIntersection),M.push(y.depthPacking)}function w(M,y){a.disableAll(),y.supportsVertexTextures&&a.enable(0),y.instancing&&a.enable(1),y.instancingColor&&a.enable(2),y.instancingMorph&&a.enable(3),y.matcap&&a.enable(4),y.envMap&&a.enable(5),y.normalMapObjectSpace&&a.enable(6),y.normalMapTangentSpace&&a.enable(7),y.clearcoat&&a.enable(8),y.iridescence&&a.enable(9),y.alphaTest&&a.enable(10),y.vertexColors&&a.enable(11),y.vertexAlphas&&a.enable(12),y.vertexUv1s&&a.enable(13),y.vertexUv2s&&a.enable(14),y.vertexUv3s&&a.enable(15),y.vertexTangents&&a.enable(16),y.anisotropy&&a.enable(17),y.alphaHash&&a.enable(18),y.batching&&a.enable(19),y.dispersion&&a.enable(20),y.batchingColor&&a.enable(21),y.gradientMap&&a.enable(22),M.push(a.mask),a.disableAll(),y.fog&&a.enable(0),y.useFog&&a.enable(1),y.flatShading&&a.enable(2),y.logarithmicDepthBuffer&&a.enable(3),y.reversedDepthBuffer&&a.enable(4),y.skinning&&a.enable(5),y.morphTargets&&a.enable(6),y.morphNormals&&a.enable(7),y.morphColors&&a.enable(8),y.premultipliedAlpha&&a.enable(9),y.shadowMapEnabled&&a.enable(10),y.doubleSided&&a.enable(11),y.flipSided&&a.enable(12),y.useDepthPacking&&a.enable(13),y.dithering&&a.enable(14),y.transmission&&a.enable(15),y.sheen&&a.enable(16),y.opaque&&a.enable(17),y.pointsUvs&&a.enable(18),y.decodeVideoTexture&&a.enable(19),y.decodeVideoTextureEmissive&&a.enable(20),y.alphaToCoverage&&a.enable(21),M.push(a.mask)}function _(M){let y=g[M.type],P;if(y){let O=Qn[y];P=Fu.clone(O.uniforms)}else P=M.uniforms;return P}function E(M,y){let P;for(let O=0,V=u.length;O<V;O++){let q=u[O];if(q.cacheKey===y){P=q,++P.usedTimes;break}}return P===void 0&&(P=new Z0(t,y,M,r),u.push(P)),P}function T(M){if(--M.usedTimes===0){let y=u.indexOf(M);u[y]=u[u.length-1],u.pop(),M.destroy()}}function R(M){c.remove(M)}function I(){c.dispose()}return{getParameters:p,getProgramCacheKey:m,getUniforms:_,acquireProgram:E,releaseProgram:T,releaseShaderCache:R,programs:u,dispose:I}}function j0(){let t=new WeakMap;function e(o){return t.has(o)}function n(o){let a=t.get(o);return a===void 0&&(a={},t.set(o,a)),a}function i(o){t.delete(o)}function s(o,a,c){t.get(o)[a]=c}function r(){t=new WeakMap}return{has:e,get:n,remove:i,update:s,dispose:r}}function $0(t,e){return t.groupOrder!==e.groupOrder?t.groupOrder-e.groupOrder:t.renderOrder!==e.renderOrder?t.renderOrder-e.renderOrder:t.material.id!==e.material.id?t.material.id-e.material.id:t.z!==e.z?t.z-e.z:t.id-e.id}function rf(t,e){return t.groupOrder!==e.groupOrder?t.groupOrder-e.groupOrder:t.renderOrder!==e.renderOrder?t.renderOrder-e.renderOrder:t.z!==e.z?e.z-t.z:t.id-e.id}function of(){let t=[],e=0,n=[],i=[],s=[];function r(){e=0,n.length=0,i.length=0,s.length=0}function o(h,f,d,g,x,p){let m=t[e];return m===void 0?(m={id:h.id,object:h,geometry:f,material:d,groupOrder:g,renderOrder:h.renderOrder,z:x,group:p},t[e]=m):(m.id=h.id,m.object=h,m.geometry=f,m.material=d,m.groupOrder=g,m.renderOrder=h.renderOrder,m.z=x,m.group=p),e++,m}function a(h,f,d,g,x,p){let m=o(h,f,d,g,x,p);d.transmission>0?i.push(m):d.transparent===!0?s.push(m):n.push(m)}function c(h,f,d,g,x,p){let m=o(h,f,d,g,x,p);d.transmission>0?i.unshift(m):d.transparent===!0?s.unshift(m):n.unshift(m)}function l(h,f){n.length>1&&n.sort(h||$0),i.length>1&&i.sort(f||rf),s.length>1&&s.sort(f||rf)}function u(){for(let h=e,f=t.length;h<f;h++){let d=t[h];if(d.id===null)break;d.id=null,d.object=null,d.geometry=null,d.material=null,d.group=null}}return{opaque:n,transmissive:i,transparent:s,init:r,push:a,unshift:c,finish:u,sort:l}}function Q0(){let t=new WeakMap;function e(i,s){let r=t.get(i),o;return r===void 0?(o=new of,t.set(i,[o])):s>=r.length?(o=new of,r.push(o)):o=r[s],o}function n(){t=new WeakMap}return{get:e,dispose:n}}function k0(){let t={};return{get:function(e){if(t[e.id]!==void 0)return t[e.id];let n;switch(e.type){case"DirectionalLight":n={direction:new U,color:new Ke};break;case"SpotLight":n={position:new U,direction:new U,color:new Ke,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":n={position:new U,color:new Ke,distance:0,decay:0};break;case"HemisphereLight":n={direction:new U,skyColor:new Ke,groundColor:new Ke};break;case"RectAreaLight":n={color:new Ke,position:new U,halfWidth:new U,halfHeight:new U};break}return t[e.id]=n,n}}}function eg(){let t={};return{get:function(e){if(t[e.id]!==void 0)return t[e.id];let n;switch(e.type){case"DirectionalLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve};break;case"SpotLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve};break;case"PointLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ve,shadowCameraNear:1,shadowCameraFar:1e3};break}return t[e.id]=n,n}}}var tg=0;function ng(t,e){return(e.castShadow?2:0)-(t.castShadow?2:0)+(e.map?1:0)-(t.map?1:0)}function ig(t){let e=new k0,n=eg(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let l=0;l<9;l++)i.probe.push(new U);let s=new U,r=new ot,o=new ot;function a(l){let u=0,h=0,f=0;for(let M=0;M<9;M++)i.probe[M].set(0,0,0);let d=0,g=0,x=0,p=0,m=0,S=0,w=0,_=0,E=0,T=0,R=0;l.sort(ng);for(let M=0,y=l.length;M<y;M++){let P=l[M],O=P.color,V=P.intensity,q=P.distance,Y=P.shadow&&P.shadow.map?P.shadow.map.texture:null;if(P.isAmbientLight)u+=O.r*V,h+=O.g*V,f+=O.b*V;else if(P.isLightProbe){for(let X=0;X<9;X++)i.probe[X].addScaledVector(P.sh.coefficients[X],V);R++}else if(P.isDirectionalLight){let X=e.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let te=P.shadow,L=n.get(P);L.shadowIntensity=te.intensity,L.shadowBias=te.bias,L.shadowNormalBias=te.normalBias,L.shadowRadius=te.radius,L.shadowMapSize=te.mapSize,i.directionalShadow[d]=L,i.directionalShadowMap[d]=Y,i.directionalShadowMatrix[d]=P.shadow.matrix,S++}i.directional[d]=X,d++}else if(P.isSpotLight){let X=e.get(P);X.position.setFromMatrixPosition(P.matrixWorld),X.color.copy(O).multiplyScalar(V),X.distance=q,X.coneCos=Math.cos(P.angle),X.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),X.decay=P.decay,i.spot[x]=X;let te=P.shadow;if(P.map&&(i.spotLightMap[E]=P.map,E++,te.updateMatrices(P),P.castShadow&&T++),i.spotLightMatrix[x]=te.matrix,P.castShadow){let L=n.get(P);L.shadowIntensity=te.intensity,L.shadowBias=te.bias,L.shadowNormalBias=te.normalBias,L.shadowRadius=te.radius,L.shadowMapSize=te.mapSize,i.spotShadow[x]=L,i.spotShadowMap[x]=Y,_++}x++}else if(P.isRectAreaLight){let X=e.get(P);X.color.copy(O).multiplyScalar(V),X.halfWidth.set(P.width*.5,0,0),X.halfHeight.set(0,P.height*.5,0),i.rectArea[p]=X,p++}else if(P.isPointLight){let X=e.get(P);if(X.color.copy(P.color).multiplyScalar(P.intensity),X.distance=P.distance,X.decay=P.decay,P.castShadow){let te=P.shadow,L=n.get(P);L.shadowIntensity=te.intensity,L.shadowBias=te.bias,L.shadowNormalBias=te.normalBias,L.shadowRadius=te.radius,L.shadowMapSize=te.mapSize,L.shadowCameraNear=te.camera.near,L.shadowCameraFar=te.camera.far,i.pointShadow[g]=L,i.pointShadowMap[g]=Y,i.pointShadowMatrix[g]=P.shadow.matrix,w++}i.point[g]=X,g++}else if(P.isHemisphereLight){let X=e.get(P);X.skyColor.copy(P.color).multiplyScalar(V),X.groundColor.copy(P.groundColor).multiplyScalar(V),i.hemi[m]=X,m++}}p>0&&(t.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=ue.LTC_FLOAT_1,i.rectAreaLTC2=ue.LTC_FLOAT_2):(i.rectAreaLTC1=ue.LTC_HALF_1,i.rectAreaLTC2=ue.LTC_HALF_2)),i.ambient[0]=u,i.ambient[1]=h,i.ambient[2]=f;let I=i.hash;(I.directionalLength!==d||I.pointLength!==g||I.spotLength!==x||I.rectAreaLength!==p||I.hemiLength!==m||I.numDirectionalShadows!==S||I.numPointShadows!==w||I.numSpotShadows!==_||I.numSpotMaps!==E||I.numLightProbes!==R)&&(i.directional.length=d,i.spot.length=x,i.rectArea.length=p,i.point.length=g,i.hemi.length=m,i.directionalShadow.length=S,i.directionalShadowMap.length=S,i.pointShadow.length=w,i.pointShadowMap.length=w,i.spotShadow.length=_,i.spotShadowMap.length=_,i.directionalShadowMatrix.length=S,i.pointShadowMatrix.length=w,i.spotLightMatrix.length=_+E-T,i.spotLightMap.length=E,i.numSpotLightShadowsWithMaps=T,i.numLightProbes=R,I.directionalLength=d,I.pointLength=g,I.spotLength=x,I.rectAreaLength=p,I.hemiLength=m,I.numDirectionalShadows=S,I.numPointShadows=w,I.numSpotShadows=_,I.numSpotMaps=E,I.numLightProbes=R,i.version=tg++)}function c(l,u){let h=0,f=0,d=0,g=0,x=0,p=u.matrixWorldInverse;for(let m=0,S=l.length;m<S;m++){let w=l[m];if(w.isDirectionalLight){let _=i.directional[h];_.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),_.direction.sub(s),_.direction.transformDirection(p),h++}else if(w.isSpotLight){let _=i.spot[d];_.position.setFromMatrixPosition(w.matrixWorld),_.position.applyMatrix4(p),_.direction.setFromMatrixPosition(w.matrixWorld),s.setFromMatrixPosition(w.target.matrixWorld),_.direction.sub(s),_.direction.transformDirection(p),d++}else if(w.isRectAreaLight){let _=i.rectArea[g];_.position.setFromMatrixPosition(w.matrixWorld),_.position.applyMatrix4(p),o.identity(),r.copy(w.matrixWorld),r.premultiply(p),o.extractRotation(r),_.halfWidth.set(w.width*.5,0,0),_.halfHeight.set(0,w.height*.5,0),_.halfWidth.applyMatrix4(o),_.halfHeight.applyMatrix4(o),g++}else if(w.isPointLight){let _=i.point[f];_.position.setFromMatrixPosition(w.matrixWorld),_.position.applyMatrix4(p),f++}else if(w.isHemisphereLight){let _=i.hemi[x];_.direction.setFromMatrixPosition(w.matrixWorld),_.direction.transformDirection(p),x++}}}return{setup:a,setupView:c,state:i}}function af(t){let e=new ig(t),n=[],i=[];function s(u){l.camera=u,n.length=0,i.length=0}function r(u){n.push(u)}function o(u){i.push(u)}function a(){e.setup(n)}function c(u){e.setupView(n,u)}let l={lightsArray:n,shadowsArray:i,camera:null,lights:e,transmissionRenderTarget:{}};return{init:s,state:l,setupLights:a,setupLightsView:c,pushLight:r,pushShadow:o}}function sg(t){let e=new WeakMap;function n(s,r=0){let o=e.get(s),a;return o===void 0?(a=new af(t),e.set(s,[a])):r>=o.length?(a=new af(t),o.push(a)):a=o[r],a}function i(){e=new WeakMap}return{get:n,dispose:i}}var rg=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,og=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function ag(t,e,n){let i=new ks,s=new Ve,r=new Ve,o=new At,a=new Zo({depthPacking:wu}),c=new Ko,l={},u=n.maxTextureSize,h={[ui]:on,[on]:ui,[Ln]:Ln},f=new Vn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ve},radius:{value:4}},vertexShader:rg,fragmentShader:og}),d=f.clone();d.defines.HORIZONTAL_PASS=1;let g=new Dn;g.setAttribute("position",new Mt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new Ut(g,f),p=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=il;let m=this.type;this.render=function(T,R,I){if(p.enabled===!1||p.autoUpdate===!1&&p.needsUpdate===!1||T.length===0)return;let M=t.getRenderTarget(),y=t.getActiveCubeFace(),P=t.getActiveMipmapLevel(),O=t.state;O.setBlending(pi),O.buffers.depth.getReversed()===!0?O.buffers.color.setClear(0,0,0,0):O.buffers.color.setClear(1,1,1,1),O.buffers.depth.setTest(!0),O.setScissorTest(!1);let V=m!==jn&&this.type===jn,q=m===jn&&this.type!==jn;for(let Y=0,X=T.length;Y<X;Y++){let te=T[Y],L=te.shadow;if(L===void 0){console.warn("THREE.WebGLShadowMap:",te,"has no shadow.");continue}if(L.autoUpdate===!1&&L.needsUpdate===!1)continue;s.copy(L.mapSize);let $=L.getFrameExtents();if(s.multiply($),r.copy(L.mapSize),(s.x>u||s.y>u)&&(s.x>u&&(r.x=Math.floor(u/$.x),s.x=r.x*$.x,L.mapSize.x=r.x),s.y>u&&(r.y=Math.floor(u/$.y),s.y=r.y*$.y,L.mapSize.y=r.y)),L.map===null||V===!0||q===!0){let W=this.type!==jn?{minFilter:Jt,magFilter:Jt}:{};L.map!==null&&L.map.dispose(),L.map=new Zn(s.x,s.y,W),L.map.texture.name=te.name+".shadowMap",L.camera.updateProjectionMatrix()}t.setRenderTarget(L.map),t.clear();let Q=L.getViewportCount();for(let W=0;W<Q;W++){let ae=L.getViewport(W);o.set(r.x*ae.x,r.y*ae.y,r.x*ae.z,r.y*ae.w),O.viewport(o),L.updateMatrices(te,W),i=L.getFrustum(),_(R,I,L.camera,te,this.type)}L.isPointLightShadow!==!0&&this.type===jn&&S(L,I),L.needsUpdate=!1}m=this.type,p.needsUpdate=!1,t.setRenderTarget(M,y,P)};function S(T,R){let I=e.update(x);f.defines.VSM_SAMPLES!==T.blurSamples&&(f.defines.VSM_SAMPLES=T.blurSamples,d.defines.VSM_SAMPLES=T.blurSamples,f.needsUpdate=!0,d.needsUpdate=!0),T.mapPass===null&&(T.mapPass=new Zn(s.x,s.y)),f.uniforms.shadow_pass.value=T.map.texture,f.uniforms.resolution.value=T.mapSize,f.uniforms.radius.value=T.radius,t.setRenderTarget(T.mapPass),t.clear(),t.renderBufferDirect(R,null,I,f,x,null),d.uniforms.shadow_pass.value=T.mapPass.texture,d.uniforms.resolution.value=T.mapSize,d.uniforms.radius.value=T.radius,t.setRenderTarget(T.map),t.clear(),t.renderBufferDirect(R,null,I,d,x,null)}function w(T,R,I,M){let y=null,P=I.isPointLight===!0?T.customDistanceMaterial:T.customDepthMaterial;if(P!==void 0)y=P;else if(y=I.isPointLight===!0?c:a,t.localClippingEnabled&&R.clipShadows===!0&&Array.isArray(R.clippingPlanes)&&R.clippingPlanes.length!==0||R.displacementMap&&R.displacementScale!==0||R.alphaMap&&R.alphaTest>0||R.map&&R.alphaTest>0||R.alphaToCoverage===!0){let O=y.uuid,V=R.uuid,q=l[O];q===void 0&&(q={},l[O]=q);let Y=q[V];Y===void 0&&(Y=y.clone(),q[V]=Y,R.addEventListener("dispose",E)),y=Y}if(y.visible=R.visible,y.wireframe=R.wireframe,M===jn?y.side=R.shadowSide!==null?R.shadowSide:R.side:y.side=R.shadowSide!==null?R.shadowSide:h[R.side],y.alphaMap=R.alphaMap,y.alphaTest=R.alphaToCoverage===!0?.5:R.alphaTest,y.map=R.map,y.clipShadows=R.clipShadows,y.clippingPlanes=R.clippingPlanes,y.clipIntersection=R.clipIntersection,y.displacementMap=R.displacementMap,y.displacementScale=R.displacementScale,y.displacementBias=R.displacementBias,y.wireframeLinewidth=R.wireframeLinewidth,y.linewidth=R.linewidth,I.isPointLight===!0&&y.isMeshDistanceMaterial===!0){let O=t.properties.get(y);O.light=I}return y}function _(T,R,I,M,y){if(T.visible===!1)return;if(T.layers.test(R.layers)&&(T.isMesh||T.isLine||T.isPoints)&&(T.castShadow||T.receiveShadow&&y===jn)&&(!T.frustumCulled||i.intersectsObject(T))){T.modelViewMatrix.multiplyMatrices(I.matrixWorldInverse,T.matrixWorld);let V=e.update(T),q=T.material;if(Array.isArray(q)){let Y=V.groups;for(let X=0,te=Y.length;X<te;X++){let L=Y[X],$=q[L.materialIndex];if($&&$.visible){let Q=w(T,$,M,y);T.onBeforeShadow(t,T,R,I,V,Q,L),t.renderBufferDirect(I,null,V,Q,T,L),T.onAfterShadow(t,T,R,I,V,Q,L)}}}else if(q.visible){let Y=w(T,q,M,y);T.onBeforeShadow(t,T,R,I,V,Y,null),t.renderBufferDirect(I,null,V,Y,T,null),T.onAfterShadow(t,T,R,I,V,Y,null)}}let O=T.children;for(let V=0,q=O.length;V<q;V++)_(O[V],R,I,M,y)}function E(T){T.target.removeEventListener("dispose",E);for(let I in l){let M=l[I],y=T.target.uuid;y in M&&(M[y].dispose(),delete M[y])}}}var cg={[oa]:aa,[ca]:ua,[la]:fa,[es]:ha,[aa]:oa,[ua]:ca,[fa]:la,[ha]:es};function lg(t,e){function n(){let D=!1,oe=new At,le=null,ye=new At(0,0,0,0);return{setMask:function(ie){le!==ie&&!D&&(t.colorMask(ie,ie,ie,ie),le=ie)},setLocked:function(ie){D=ie},setClear:function(ie,k,Ee,Xe,xt){xt===!0&&(ie*=Xe,k*=Xe,Ee*=Xe),oe.set(ie,k,Ee,Xe),ye.equals(oe)===!1&&(t.clearColor(ie,k,Ee,Xe),ye.copy(oe))},reset:function(){D=!1,le=null,ye.set(-1,0,0,0)}}}function i(){let D=!1,oe=!1,le=null,ye=null,ie=null;return{setReversed:function(k){if(oe!==k){let Ee=e.get("EXT_clip_control");k?Ee.clipControlEXT(Ee.LOWER_LEFT_EXT,Ee.ZERO_TO_ONE_EXT):Ee.clipControlEXT(Ee.LOWER_LEFT_EXT,Ee.NEGATIVE_ONE_TO_ONE_EXT),oe=k;let Xe=ie;ie=null,this.setClear(Xe)}},getReversed:function(){return oe},setTest:function(k){k?j(t.DEPTH_TEST):he(t.DEPTH_TEST)},setMask:function(k){le!==k&&!D&&(t.depthMask(k),le=k)},setFunc:function(k){if(oe&&(k=cg[k]),ye!==k){switch(k){case oa:t.depthFunc(t.NEVER);break;case aa:t.depthFunc(t.ALWAYS);break;case ca:t.depthFunc(t.LESS);break;case es:t.depthFunc(t.LEQUAL);break;case la:t.depthFunc(t.EQUAL);break;case ha:t.depthFunc(t.GEQUAL);break;case ua:t.depthFunc(t.GREATER);break;case fa:t.depthFunc(t.NOTEQUAL);break;default:t.depthFunc(t.LEQUAL)}ye=k}},setLocked:function(k){D=k},setClear:function(k){ie!==k&&(oe&&(k=1-k),t.clearDepth(k),ie=k)},reset:function(){D=!1,le=null,ye=null,ie=null,oe=!1}}}function s(){let D=!1,oe=null,le=null,ye=null,ie=null,k=null,Ee=null,Xe=null,xt=null;return{setTest:function(ct){D||(ct?j(t.STENCIL_TEST):he(t.STENCIL_TEST))},setMask:function(ct){oe!==ct&&!D&&(t.stencilMask(ct),oe=ct)},setFunc:function(ct,ii,Xn){(le!==ct||ye!==ii||ie!==Xn)&&(t.stencilFunc(ct,ii,Xn),le=ct,ye=ii,ie=Xn)},setOp:function(ct,ii,Xn){(k!==ct||Ee!==ii||Xe!==Xn)&&(t.stencilOp(ct,ii,Xn),k=ct,Ee=ii,Xe=Xn)},setLocked:function(ct){D=ct},setClear:function(ct){xt!==ct&&(t.clearStencil(ct),xt=ct)},reset:function(){D=!1,oe=null,le=null,ye=null,ie=null,k=null,Ee=null,Xe=null,xt=null}}}let r=new n,o=new i,a=new s,c=new WeakMap,l=new WeakMap,u={},h={},f=new WeakMap,d=[],g=null,x=!1,p=null,m=null,S=null,w=null,_=null,E=null,T=null,R=new Ke(0,0,0),I=0,M=!1,y=null,P=null,O=null,V=null,q=null,Y=t.getParameter(t.MAX_COMBINED_TEXTURE_IMAGE_UNITS),X=!1,te=0,L=t.getParameter(t.VERSION);L.indexOf("WebGL")!==-1?(te=parseFloat(/^WebGL (\d)/.exec(L)[1]),X=te>=1):L.indexOf("OpenGL ES")!==-1&&(te=parseFloat(/^OpenGL ES (\d)/.exec(L)[1]),X=te>=2);let $=null,Q={},W=t.getParameter(t.SCISSOR_BOX),ae=t.getParameter(t.VIEWPORT),ge=new At().fromArray(W),we=new At().fromArray(ae);function xe(D,oe,le,ye){let ie=new Uint8Array(4),k=t.createTexture();t.bindTexture(D,k),t.texParameteri(D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(D,t.TEXTURE_MAG_FILTER,t.NEAREST);for(let Ee=0;Ee<le;Ee++)D===t.TEXTURE_3D||D===t.TEXTURE_2D_ARRAY?t.texImage3D(oe,0,t.RGBA,1,1,ye,0,t.RGBA,t.UNSIGNED_BYTE,ie):t.texImage2D(oe+Ee,0,t.RGBA,1,1,0,t.RGBA,t.UNSIGNED_BYTE,ie);return k}let H={};H[t.TEXTURE_2D]=xe(t.TEXTURE_2D,t.TEXTURE_2D,1),H[t.TEXTURE_CUBE_MAP]=xe(t.TEXTURE_CUBE_MAP,t.TEXTURE_CUBE_MAP_POSITIVE_X,6),H[t.TEXTURE_2D_ARRAY]=xe(t.TEXTURE_2D_ARRAY,t.TEXTURE_2D_ARRAY,1,1),H[t.TEXTURE_3D]=xe(t.TEXTURE_3D,t.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),j(t.DEPTH_TEST),o.setFunc(es),Pe(!1),Me(nl),j(t.CULL_FACE),it(pi);function j(D){u[D]!==!0&&(t.enable(D),u[D]=!0)}function he(D){u[D]!==!1&&(t.disable(D),u[D]=!1)}function Le(D,oe){return h[D]!==oe?(t.bindFramebuffer(D,oe),h[D]=oe,D===t.DRAW_FRAMEBUFFER&&(h[t.FRAMEBUFFER]=oe),D===t.FRAMEBUFFER&&(h[t.DRAW_FRAMEBUFFER]=oe),!0):!1}function _e(D,oe){let le=d,ye=!1;if(D){le=f.get(oe),le===void 0&&(le=[],f.set(oe,le));let ie=D.textures;if(le.length!==ie.length||le[0]!==t.COLOR_ATTACHMENT0){for(let k=0,Ee=ie.length;k<Ee;k++)le[k]=t.COLOR_ATTACHMENT0+k;le.length=ie.length,ye=!0}}else le[0]!==t.BACK&&(le[0]=t.BACK,ye=!0);ye&&t.drawBuffers(le)}function We(D){return g!==D?(t.useProgram(D),g=D,!0):!1}let je={[Pi]:t.FUNC_ADD,[$h]:t.FUNC_SUBTRACT,[Qh]:t.FUNC_REVERSE_SUBTRACT};je[kh]=t.MIN,je[eu]=t.MAX;let C={[tu]:t.ZERO,[nu]:t.ONE,[iu]:t.SRC_COLOR,[zo]:t.SRC_ALPHA,[lu]:t.SRC_ALPHA_SATURATE,[au]:t.DST_COLOR,[ru]:t.DST_ALPHA,[su]:t.ONE_MINUS_SRC_COLOR,[Vo]:t.ONE_MINUS_SRC_ALPHA,[cu]:t.ONE_MINUS_DST_COLOR,[ou]:t.ONE_MINUS_DST_ALPHA,[hu]:t.CONSTANT_COLOR,[uu]:t.ONE_MINUS_CONSTANT_COLOR,[fu]:t.CONSTANT_ALPHA,[du]:t.ONE_MINUS_CONSTANT_ALPHA};function it(D,oe,le,ye,ie,k,Ee,Xe,xt,ct){if(D===pi){x===!0&&(he(t.BLEND),x=!1);return}if(x===!1&&(j(t.BLEND),x=!0),D!==jh){if(D!==p||ct!==M){if((m!==Pi||_!==Pi)&&(t.blendEquation(t.FUNC_ADD),m=Pi,_=Pi),ct)switch(D){case ki:t.blendFuncSeparate(t.ONE,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA);break;case sl:t.blendFunc(t.ONE,t.ONE);break;case rl:t.blendFuncSeparate(t.ZERO,t.ONE_MINUS_SRC_COLOR,t.ZERO,t.ONE);break;case ol:t.blendFuncSeparate(t.DST_COLOR,t.ONE_MINUS_SRC_ALPHA,t.ZERO,t.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",D);break}else switch(D){case ki:t.blendFuncSeparate(t.SRC_ALPHA,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA);break;case sl:t.blendFuncSeparate(t.SRC_ALPHA,t.ONE,t.ONE,t.ONE);break;case rl:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case ol:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",D);break}S=null,w=null,E=null,T=null,R.set(0,0,0),I=0,p=D,M=ct}return}ie=ie||oe,k=k||le,Ee=Ee||ye,(oe!==m||ie!==_)&&(t.blendEquationSeparate(je[oe],je[ie]),m=oe,_=ie),(le!==S||ye!==w||k!==E||Ee!==T)&&(t.blendFuncSeparate(C[le],C[ye],C[k],C[Ee]),S=le,w=ye,E=k,T=Ee),(Xe.equals(R)===!1||xt!==I)&&(t.blendColor(Xe.r,Xe.g,Xe.b,xt),R.copy(Xe),I=xt),p=D,M=!1}function Fe(D,oe){D.side===Ln?he(t.CULL_FACE):j(t.CULL_FACE);let le=D.side===on;oe&&(le=!le),Pe(le),D.blending===ki&&D.transparent===!1?it(pi):it(D.blending,D.blendEquation,D.blendSrc,D.blendDst,D.blendEquationAlpha,D.blendSrcAlpha,D.blendDstAlpha,D.blendColor,D.blendAlpha,D.premultipliedAlpha),o.setFunc(D.depthFunc),o.setTest(D.depthTest),o.setMask(D.depthWrite),r.setMask(D.colorWrite);let ye=D.stencilWrite;a.setTest(ye),ye&&(a.setMask(D.stencilWriteMask),a.setFunc(D.stencilFunc,D.stencilRef,D.stencilFuncMask),a.setOp(D.stencilFail,D.stencilZFail,D.stencilZPass)),Te(D.polygonOffset,D.polygonOffsetFactor,D.polygonOffsetUnits),D.alphaToCoverage===!0?j(t.SAMPLE_ALPHA_TO_COVERAGE):he(t.SAMPLE_ALPHA_TO_COVERAGE)}function Pe(D){y!==D&&(D?t.frontFace(t.CW):t.frontFace(t.CCW),y=D)}function Me(D){D!==Kh?(j(t.CULL_FACE),D!==P&&(D===nl?t.cullFace(t.BACK):D===Jh?t.cullFace(t.FRONT):t.cullFace(t.FRONT_AND_BACK))):he(t.CULL_FACE),P=D}function gt(D){D!==O&&(X&&t.lineWidth(D),O=D)}function Te(D,oe,le){D?(j(t.POLYGON_OFFSET_FILL),(V!==oe||q!==le)&&(t.polygonOffset(oe,le),V=oe,q=le)):he(t.POLYGON_OFFSET_FILL)}function Ze(D){D?j(t.SCISSOR_TEST):he(t.SCISSOR_TEST)}function zt(D){D===void 0&&(D=t.TEXTURE0+Y-1),$!==D&&(t.activeTexture(D),$=D)}function Dt(D,oe,le){le===void 0&&($===null?le=t.TEXTURE0+Y-1:le=$);let ye=Q[le];ye===void 0&&(ye={type:void 0,texture:void 0},Q[le]=ye),(ye.type!==D||ye.texture!==oe)&&($!==le&&(t.activeTexture(le),$=le),t.bindTexture(D,oe||H[D]),ye.type=D,ye.texture=oe)}function A(){let D=Q[$];D!==void 0&&D.type!==void 0&&(t.bindTexture(D.type,null),D.type=void 0,D.texture=void 0)}function b(){try{t.compressedTexImage2D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function B(){try{t.compressedTexImage3D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function J(){try{t.texSubImage2D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function ee(){try{t.texSubImage3D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Z(){try{t.compressedTexSubImage2D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Ie(){try{t.compressedTexSubImage3D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function ce(){try{t.texStorage2D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Ae(){try{t.texStorage3D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function Re(){try{t.texImage2D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function re(){try{t.texImage3D(...arguments)}catch(D){console.error("THREE.WebGLState:",D)}}function me(D){ge.equals(D)===!1&&(t.scissor(D.x,D.y,D.z,D.w),ge.copy(D))}function ze(D){we.equals(D)===!1&&(t.viewport(D.x,D.y,D.z,D.w),we.copy(D))}function Ce(D,oe){let le=l.get(oe);le===void 0&&(le=new WeakMap,l.set(oe,le));let ye=le.get(D);ye===void 0&&(ye=t.getUniformBlockIndex(oe,D.name),le.set(D,ye))}function de(D,oe){let ye=l.get(oe).get(D);c.get(oe)!==ye&&(t.uniformBlockBinding(oe,ye,D.__bindingPointIndex),c.set(oe,ye))}function Ye(){t.disable(t.BLEND),t.disable(t.CULL_FACE),t.disable(t.DEPTH_TEST),t.disable(t.POLYGON_OFFSET_FILL),t.disable(t.SCISSOR_TEST),t.disable(t.STENCIL_TEST),t.disable(t.SAMPLE_ALPHA_TO_COVERAGE),t.blendEquation(t.FUNC_ADD),t.blendFunc(t.ONE,t.ZERO),t.blendFuncSeparate(t.ONE,t.ZERO,t.ONE,t.ZERO),t.blendColor(0,0,0,0),t.colorMask(!0,!0,!0,!0),t.clearColor(0,0,0,0),t.depthMask(!0),t.depthFunc(t.LESS),o.setReversed(!1),t.clearDepth(1),t.stencilMask(4294967295),t.stencilFunc(t.ALWAYS,0,4294967295),t.stencilOp(t.KEEP,t.KEEP,t.KEEP),t.clearStencil(0),t.cullFace(t.BACK),t.frontFace(t.CCW),t.polygonOffset(0,0),t.activeTexture(t.TEXTURE0),t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindFramebuffer(t.DRAW_FRAMEBUFFER,null),t.bindFramebuffer(t.READ_FRAMEBUFFER,null),t.useProgram(null),t.lineWidth(1),t.scissor(0,0,t.canvas.width,t.canvas.height),t.viewport(0,0,t.canvas.width,t.canvas.height),u={},$=null,Q={},h={},f=new WeakMap,d=[],g=null,x=!1,p=null,m=null,S=null,w=null,_=null,E=null,T=null,R=new Ke(0,0,0),I=0,M=!1,y=null,P=null,O=null,V=null,q=null,ge.set(0,0,t.canvas.width,t.canvas.height),we.set(0,0,t.canvas.width,t.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:j,disable:he,bindFramebuffer:Le,drawBuffers:_e,useProgram:We,setBlending:it,setMaterial:Fe,setFlipSided:Pe,setCullFace:Me,setLineWidth:gt,setPolygonOffset:Te,setScissorTest:Ze,activeTexture:zt,bindTexture:Dt,unbindTexture:A,compressedTexImage2D:b,compressedTexImage3D:B,texImage2D:Re,texImage3D:re,updateUBOMapping:Ce,uniformBlockBinding:de,texStorage2D:ce,texStorage3D:Ae,texSubImage2D:J,texSubImage3D:ee,compressedTexSubImage2D:Z,compressedTexSubImage3D:Ie,scissor:me,viewport:ze,reset:Ye}}function hg(t,e,n,i,s,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,c=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),l=new Ve,u=new WeakMap,h,f=new WeakMap,d=!1;try{d=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(A,b){return d?new OffscreenCanvas(A,b):Ir("canvas")}function x(A,b,B){let J=1,ee=Dt(A);if((ee.width>B||ee.height>B)&&(J=B/Math.max(ee.width,ee.height)),J<1)if(typeof HTMLImageElement<"u"&&A instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&A instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&A instanceof ImageBitmap||typeof VideoFrame<"u"&&A instanceof VideoFrame){let Z=Math.floor(J*ee.width),Ie=Math.floor(J*ee.height);h===void 0&&(h=g(Z,Ie));let ce=b?g(Z,Ie):h;return ce.width=Z,ce.height=Ie,ce.getContext("2d").drawImage(A,0,0,Z,Ie),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+ee.width+"x"+ee.height+") to ("+Z+"x"+Ie+")."),ce}else return"data"in A&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+ee.width+"x"+ee.height+")."),A;return A}function p(A){return A.generateMipmaps}function m(A){t.generateMipmap(A)}function S(A){return A.isWebGLCubeRenderTarget?t.TEXTURE_CUBE_MAP:A.isWebGL3DRenderTarget?t.TEXTURE_3D:A.isWebGLArrayRenderTarget||A.isCompressedArrayTexture?t.TEXTURE_2D_ARRAY:t.TEXTURE_2D}function w(A,b,B,J,ee=!1){if(A!==null){if(t[A]!==void 0)return t[A];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+A+"'")}let Z=b;if(b===t.RED&&(B===t.FLOAT&&(Z=t.R32F),B===t.HALF_FLOAT&&(Z=t.R16F),B===t.UNSIGNED_BYTE&&(Z=t.R8)),b===t.RED_INTEGER&&(B===t.UNSIGNED_BYTE&&(Z=t.R8UI),B===t.UNSIGNED_SHORT&&(Z=t.R16UI),B===t.UNSIGNED_INT&&(Z=t.R32UI),B===t.BYTE&&(Z=t.R8I),B===t.SHORT&&(Z=t.R16I),B===t.INT&&(Z=t.R32I)),b===t.RG&&(B===t.FLOAT&&(Z=t.RG32F),B===t.HALF_FLOAT&&(Z=t.RG16F),B===t.UNSIGNED_BYTE&&(Z=t.RG8)),b===t.RG_INTEGER&&(B===t.UNSIGNED_BYTE&&(Z=t.RG8UI),B===t.UNSIGNED_SHORT&&(Z=t.RG16UI),B===t.UNSIGNED_INT&&(Z=t.RG32UI),B===t.BYTE&&(Z=t.RG8I),B===t.SHORT&&(Z=t.RG16I),B===t.INT&&(Z=t.RG32I)),b===t.RGB_INTEGER&&(B===t.UNSIGNED_BYTE&&(Z=t.RGB8UI),B===t.UNSIGNED_SHORT&&(Z=t.RGB16UI),B===t.UNSIGNED_INT&&(Z=t.RGB32UI),B===t.BYTE&&(Z=t.RGB8I),B===t.SHORT&&(Z=t.RGB16I),B===t.INT&&(Z=t.RGB32I)),b===t.RGBA_INTEGER&&(B===t.UNSIGNED_BYTE&&(Z=t.RGBA8UI),B===t.UNSIGNED_SHORT&&(Z=t.RGBA16UI),B===t.UNSIGNED_INT&&(Z=t.RGBA32UI),B===t.BYTE&&(Z=t.RGBA8I),B===t.SHORT&&(Z=t.RGBA16I),B===t.INT&&(Z=t.RGBA32I)),b===t.RGB&&(B===t.UNSIGNED_INT_5_9_9_9_REV&&(Z=t.RGB9_E5),B===t.UNSIGNED_INT_10F_11F_11F_REV&&(Z=t.R11F_G11F_B10F)),b===t.RGBA){let Ie=ee?Rr:st.getTransfer(J);B===t.FLOAT&&(Z=t.RGBA32F),B===t.HALF_FLOAT&&(Z=t.RGBA16F),B===t.UNSIGNED_BYTE&&(Z=Ie===ht?t.SRGB8_ALPHA8:t.RGBA8),B===t.UNSIGNED_SHORT_4_4_4_4&&(Z=t.RGBA4),B===t.UNSIGNED_SHORT_5_5_5_1&&(Z=t.RGB5_A1)}return(Z===t.R16F||Z===t.R32F||Z===t.RG16F||Z===t.RG32F||Z===t.RGBA16F||Z===t.RGBA32F)&&e.get("EXT_color_buffer_float"),Z}function _(A,b){let B;return A?b===null||b===Bi||b===rr?B=t.DEPTH24_STENCIL8:b===Gn?B=t.DEPTH32F_STENCIL8:b===ir&&(B=t.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):b===null||b===Bi||b===rr?B=t.DEPTH_COMPONENT24:b===Gn?B=t.DEPTH_COMPONENT32F:b===ir&&(B=t.DEPTH_COMPONENT16),B}function E(A,b){return p(A)===!0||A.isFramebufferTexture&&A.minFilter!==Jt&&A.minFilter!==Mn?Math.log2(Math.max(b.width,b.height))+1:A.mipmaps!==void 0&&A.mipmaps.length>0?A.mipmaps.length:A.isCompressedTexture&&Array.isArray(A.image)?b.mipmaps.length:1}function T(A){let b=A.target;b.removeEventListener("dispose",T),I(b),b.isVideoTexture&&u.delete(b)}function R(A){let b=A.target;b.removeEventListener("dispose",R),y(b)}function I(A){let b=i.get(A);if(b.__webglInit===void 0)return;let B=A.source,J=f.get(B);if(J){let ee=J[b.__cacheKey];ee.usedTimes--,ee.usedTimes===0&&M(A),Object.keys(J).length===0&&f.delete(B)}i.remove(A)}function M(A){let b=i.get(A);t.deleteTexture(b.__webglTexture);let B=A.source,J=f.get(B);delete J[b.__cacheKey],o.memory.textures--}function y(A){let b=i.get(A);if(A.depthTexture&&(A.depthTexture.dispose(),i.remove(A.depthTexture)),A.isWebGLCubeRenderTarget)for(let J=0;J<6;J++){if(Array.isArray(b.__webglFramebuffer[J]))for(let ee=0;ee<b.__webglFramebuffer[J].length;ee++)t.deleteFramebuffer(b.__webglFramebuffer[J][ee]);else t.deleteFramebuffer(b.__webglFramebuffer[J]);b.__webglDepthbuffer&&t.deleteRenderbuffer(b.__webglDepthbuffer[J])}else{if(Array.isArray(b.__webglFramebuffer))for(let J=0;J<b.__webglFramebuffer.length;J++)t.deleteFramebuffer(b.__webglFramebuffer[J]);else t.deleteFramebuffer(b.__webglFramebuffer);if(b.__webglDepthbuffer&&t.deleteRenderbuffer(b.__webglDepthbuffer),b.__webglMultisampledFramebuffer&&t.deleteFramebuffer(b.__webglMultisampledFramebuffer),b.__webglColorRenderbuffer)for(let J=0;J<b.__webglColorRenderbuffer.length;J++)b.__webglColorRenderbuffer[J]&&t.deleteRenderbuffer(b.__webglColorRenderbuffer[J]);b.__webglDepthRenderbuffer&&t.deleteRenderbuffer(b.__webglDepthRenderbuffer)}let B=A.textures;for(let J=0,ee=B.length;J<ee;J++){let Z=i.get(B[J]);Z.__webglTexture&&(t.deleteTexture(Z.__webglTexture),o.memory.textures--),i.remove(B[J])}i.remove(A)}let P=0;function O(){P=0}function V(){let A=P;return A>=s.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+A+" texture units while this GPU supports only "+s.maxTextures),P+=1,A}function q(A){let b=[];return b.push(A.wrapS),b.push(A.wrapT),b.push(A.wrapR||0),b.push(A.magFilter),b.push(A.minFilter),b.push(A.anisotropy),b.push(A.internalFormat),b.push(A.format),b.push(A.type),b.push(A.generateMipmaps),b.push(A.premultiplyAlpha),b.push(A.flipY),b.push(A.unpackAlignment),b.push(A.colorSpace),b.join()}function Y(A,b){let B=i.get(A);if(A.isVideoTexture&&Ze(A),A.isRenderTargetTexture===!1&&A.isExternalTexture!==!0&&A.version>0&&B.__version!==A.version){let J=A.image;if(J===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(J.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{H(B,A,b);return}}else A.isExternalTexture&&(B.__webglTexture=A.sourceTexture?A.sourceTexture:null);n.bindTexture(t.TEXTURE_2D,B.__webglTexture,t.TEXTURE0+b)}function X(A,b){let B=i.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&B.__version!==A.version){H(B,A,b);return}n.bindTexture(t.TEXTURE_2D_ARRAY,B.__webglTexture,t.TEXTURE0+b)}function te(A,b){let B=i.get(A);if(A.isRenderTargetTexture===!1&&A.version>0&&B.__version!==A.version){H(B,A,b);return}n.bindTexture(t.TEXTURE_3D,B.__webglTexture,t.TEXTURE0+b)}function L(A,b){let B=i.get(A);if(A.version>0&&B.__version!==A.version){j(B,A,b);return}n.bindTexture(t.TEXTURE_CUBE_MAP,B.__webglTexture,t.TEXTURE0+b)}let $={[Xs]:t.REPEAT,[qn]:t.CLAMP_TO_EDGE,[qs]:t.MIRRORED_REPEAT},Q={[Jt]:t.NEAREST,[ma]:t.NEAREST_MIPMAP_NEAREST,[hs]:t.NEAREST_MIPMAP_LINEAR,[Mn]:t.LINEAR,[nr]:t.LINEAR_MIPMAP_NEAREST,[$n]:t.LINEAR_MIPMAP_LINEAR},W={[Tu]:t.NEVER,[Du]:t.ALWAYS,[Au]:t.LESS,[xl]:t.LEQUAL,[Ru]:t.EQUAL,[Pu]:t.GEQUAL,[Cu]:t.GREATER,[Iu]:t.NOTEQUAL};function ae(A,b){if(b.type===Gn&&e.has("OES_texture_float_linear")===!1&&(b.magFilter===Mn||b.magFilter===nr||b.magFilter===hs||b.magFilter===$n||b.minFilter===Mn||b.minFilter===nr||b.minFilter===hs||b.minFilter===$n)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),t.texParameteri(A,t.TEXTURE_WRAP_S,$[b.wrapS]),t.texParameteri(A,t.TEXTURE_WRAP_T,$[b.wrapT]),(A===t.TEXTURE_3D||A===t.TEXTURE_2D_ARRAY)&&t.texParameteri(A,t.TEXTURE_WRAP_R,$[b.wrapR]),t.texParameteri(A,t.TEXTURE_MAG_FILTER,Q[b.magFilter]),t.texParameteri(A,t.TEXTURE_MIN_FILTER,Q[b.minFilter]),b.compareFunction&&(t.texParameteri(A,t.TEXTURE_COMPARE_MODE,t.COMPARE_REF_TO_TEXTURE),t.texParameteri(A,t.TEXTURE_COMPARE_FUNC,W[b.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(b.magFilter===Jt||b.minFilter!==hs&&b.minFilter!==$n||b.type===Gn&&e.has("OES_texture_float_linear")===!1)return;if(b.anisotropy>1||i.get(b).__currentAnisotropy){let B=e.get("EXT_texture_filter_anisotropic");t.texParameterf(A,B.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(b.anisotropy,s.getMaxAnisotropy())),i.get(b).__currentAnisotropy=b.anisotropy}}}function ge(A,b){let B=!1;A.__webglInit===void 0&&(A.__webglInit=!0,b.addEventListener("dispose",T));let J=b.source,ee=f.get(J);ee===void 0&&(ee={},f.set(J,ee));let Z=q(b);if(Z!==A.__cacheKey){ee[Z]===void 0&&(ee[Z]={texture:t.createTexture(),usedTimes:0},o.memory.textures++,B=!0),ee[Z].usedTimes++;let Ie=ee[A.__cacheKey];Ie!==void 0&&(ee[A.__cacheKey].usedTimes--,Ie.usedTimes===0&&M(b)),A.__cacheKey=Z,A.__webglTexture=ee[Z].texture}return B}function we(A,b,B){return Math.floor(Math.floor(A/B)/b)}function xe(A,b,B,J){let Z=A.updateRanges;if(Z.length===0)n.texSubImage2D(t.TEXTURE_2D,0,0,0,b.width,b.height,B,J,b.data);else{Z.sort((re,me)=>re.start-me.start);let Ie=0;for(let re=1;re<Z.length;re++){let me=Z[Ie],ze=Z[re],Ce=me.start+me.count,de=we(ze.start,b.width,4),Ye=we(me.start,b.width,4);ze.start<=Ce+1&&de===Ye&&we(ze.start+ze.count-1,b.width,4)===de?me.count=Math.max(me.count,ze.start+ze.count-me.start):(++Ie,Z[Ie]=ze)}Z.length=Ie+1;let ce=t.getParameter(t.UNPACK_ROW_LENGTH),Ae=t.getParameter(t.UNPACK_SKIP_PIXELS),Re=t.getParameter(t.UNPACK_SKIP_ROWS);t.pixelStorei(t.UNPACK_ROW_LENGTH,b.width);for(let re=0,me=Z.length;re<me;re++){let ze=Z[re],Ce=Math.floor(ze.start/4),de=Math.ceil(ze.count/4),Ye=Ce%b.width,D=Math.floor(Ce/b.width),oe=de,le=1;t.pixelStorei(t.UNPACK_SKIP_PIXELS,Ye),t.pixelStorei(t.UNPACK_SKIP_ROWS,D),n.texSubImage2D(t.TEXTURE_2D,0,Ye,D,oe,le,B,J,b.data)}A.clearUpdateRanges(),t.pixelStorei(t.UNPACK_ROW_LENGTH,ce),t.pixelStorei(t.UNPACK_SKIP_PIXELS,Ae),t.pixelStorei(t.UNPACK_SKIP_ROWS,Re)}}function H(A,b,B){let J=t.TEXTURE_2D;(b.isDataArrayTexture||b.isCompressedArrayTexture)&&(J=t.TEXTURE_2D_ARRAY),b.isData3DTexture&&(J=t.TEXTURE_3D);let ee=ge(A,b),Z=b.source;n.bindTexture(J,A.__webglTexture,t.TEXTURE0+B);let Ie=i.get(Z);if(Z.version!==Ie.__version||ee===!0){n.activeTexture(t.TEXTURE0+B);let ce=st.getPrimaries(st.workingColorSpace),Ae=b.colorSpace===Wn?null:st.getPrimaries(b.colorSpace),Re=b.colorSpace===Wn||ce===Ae?t.NONE:t.BROWSER_DEFAULT_WEBGL;t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,b.flipY),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,b.premultiplyAlpha),t.pixelStorei(t.UNPACK_ALIGNMENT,b.unpackAlignment),t.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,Re);let re=x(b.image,!1,s.maxTextureSize);re=zt(b,re);let me=r.convert(b.format,b.colorSpace),ze=r.convert(b.type),Ce=w(b.internalFormat,me,ze,b.colorSpace,b.isVideoTexture);ae(J,b);let de,Ye=b.mipmaps,D=b.isVideoTexture!==!0,oe=Ie.__version===void 0||ee===!0,le=Z.dataReady,ye=E(b,re);if(b.isDepthTexture)Ce=_(b.format===or,b.type),oe&&(D?n.texStorage2D(t.TEXTURE_2D,1,Ce,re.width,re.height):n.texImage2D(t.TEXTURE_2D,0,Ce,re.width,re.height,0,me,ze,null));else if(b.isDataTexture)if(Ye.length>0){D&&oe&&n.texStorage2D(t.TEXTURE_2D,ye,Ce,Ye[0].width,Ye[0].height);for(let ie=0,k=Ye.length;ie<k;ie++)de=Ye[ie],D?le&&n.texSubImage2D(t.TEXTURE_2D,ie,0,0,de.width,de.height,me,ze,de.data):n.texImage2D(t.TEXTURE_2D,ie,Ce,de.width,de.height,0,me,ze,de.data);b.generateMipmaps=!1}else D?(oe&&n.texStorage2D(t.TEXTURE_2D,ye,Ce,re.width,re.height),le&&xe(b,re,me,ze)):n.texImage2D(t.TEXTURE_2D,0,Ce,re.width,re.height,0,me,ze,re.data);else if(b.isCompressedTexture)if(b.isCompressedArrayTexture){D&&oe&&n.texStorage3D(t.TEXTURE_2D_ARRAY,ye,Ce,Ye[0].width,Ye[0].height,re.depth);for(let ie=0,k=Ye.length;ie<k;ie++)if(de=Ye[ie],b.format!==un)if(me!==null)if(D){if(le)if(b.layerUpdates.size>0){let Ee=wl(de.width,de.height,b.format,b.type);for(let Xe of b.layerUpdates){let xt=de.data.subarray(Xe*Ee/de.data.BYTES_PER_ELEMENT,(Xe+1)*Ee/de.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(t.TEXTURE_2D_ARRAY,ie,0,0,Xe,de.width,de.height,1,me,xt)}b.clearLayerUpdates()}else n.compressedTexSubImage3D(t.TEXTURE_2D_ARRAY,ie,0,0,0,de.width,de.height,re.depth,me,de.data)}else n.compressedTexImage3D(t.TEXTURE_2D_ARRAY,ie,Ce,de.width,de.height,re.depth,0,de.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else D?le&&n.texSubImage3D(t.TEXTURE_2D_ARRAY,ie,0,0,0,de.width,de.height,re.depth,me,ze,de.data):n.texImage3D(t.TEXTURE_2D_ARRAY,ie,Ce,de.width,de.height,re.depth,0,me,ze,de.data)}else{D&&oe&&n.texStorage2D(t.TEXTURE_2D,ye,Ce,Ye[0].width,Ye[0].height);for(let ie=0,k=Ye.length;ie<k;ie++)de=Ye[ie],b.format!==un?me!==null?D?le&&n.compressedTexSubImage2D(t.TEXTURE_2D,ie,0,0,de.width,de.height,me,de.data):n.compressedTexImage2D(t.TEXTURE_2D,ie,Ce,de.width,de.height,0,de.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):D?le&&n.texSubImage2D(t.TEXTURE_2D,ie,0,0,de.width,de.height,me,ze,de.data):n.texImage2D(t.TEXTURE_2D,ie,Ce,de.width,de.height,0,me,ze,de.data)}else if(b.isDataArrayTexture)if(D){if(oe&&n.texStorage3D(t.TEXTURE_2D_ARRAY,ye,Ce,re.width,re.height,re.depth),le)if(b.layerUpdates.size>0){let ie=wl(re.width,re.height,b.format,b.type);for(let k of b.layerUpdates){let Ee=re.data.subarray(k*ie/re.data.BYTES_PER_ELEMENT,(k+1)*ie/re.data.BYTES_PER_ELEMENT);n.texSubImage3D(t.TEXTURE_2D_ARRAY,0,0,0,k,re.width,re.height,1,me,ze,Ee)}b.clearLayerUpdates()}else n.texSubImage3D(t.TEXTURE_2D_ARRAY,0,0,0,0,re.width,re.height,re.depth,me,ze,re.data)}else n.texImage3D(t.TEXTURE_2D_ARRAY,0,Ce,re.width,re.height,re.depth,0,me,ze,re.data);else if(b.isData3DTexture)D?(oe&&n.texStorage3D(t.TEXTURE_3D,ye,Ce,re.width,re.height,re.depth),le&&n.texSubImage3D(t.TEXTURE_3D,0,0,0,0,re.width,re.height,re.depth,me,ze,re.data)):n.texImage3D(t.TEXTURE_3D,0,Ce,re.width,re.height,re.depth,0,me,ze,re.data);else if(b.isFramebufferTexture){if(oe)if(D)n.texStorage2D(t.TEXTURE_2D,ye,Ce,re.width,re.height);else{let ie=re.width,k=re.height;for(let Ee=0;Ee<ye;Ee++)n.texImage2D(t.TEXTURE_2D,Ee,Ce,ie,k,0,me,ze,null),ie>>=1,k>>=1}}else if(Ye.length>0){if(D&&oe){let ie=Dt(Ye[0]);n.texStorage2D(t.TEXTURE_2D,ye,Ce,ie.width,ie.height)}for(let ie=0,k=Ye.length;ie<k;ie++)de=Ye[ie],D?le&&n.texSubImage2D(t.TEXTURE_2D,ie,0,0,me,ze,de):n.texImage2D(t.TEXTURE_2D,ie,Ce,me,ze,de);b.generateMipmaps=!1}else if(D){if(oe){let ie=Dt(re);n.texStorage2D(t.TEXTURE_2D,ye,Ce,ie.width,ie.height)}le&&n.texSubImage2D(t.TEXTURE_2D,0,0,0,me,ze,re)}else n.texImage2D(t.TEXTURE_2D,0,Ce,me,ze,re);p(b)&&m(J),Ie.__version=Z.version,b.onUpdate&&b.onUpdate(b)}A.__version=b.version}function j(A,b,B){if(b.image.length!==6)return;let J=ge(A,b),ee=b.source;n.bindTexture(t.TEXTURE_CUBE_MAP,A.__webglTexture,t.TEXTURE0+B);let Z=i.get(ee);if(ee.version!==Z.__version||J===!0){n.activeTexture(t.TEXTURE0+B);let Ie=st.getPrimaries(st.workingColorSpace),ce=b.colorSpace===Wn?null:st.getPrimaries(b.colorSpace),Ae=b.colorSpace===Wn||Ie===ce?t.NONE:t.BROWSER_DEFAULT_WEBGL;t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,b.flipY),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,b.premultiplyAlpha),t.pixelStorei(t.UNPACK_ALIGNMENT,b.unpackAlignment),t.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ae);let Re=b.isCompressedTexture||b.image[0].isCompressedTexture,re=b.image[0]&&b.image[0].isDataTexture,me=[];for(let k=0;k<6;k++)!Re&&!re?me[k]=x(b.image[k],!0,s.maxCubemapSize):me[k]=re?b.image[k].image:b.image[k],me[k]=zt(b,me[k]);let ze=me[0],Ce=r.convert(b.format,b.colorSpace),de=r.convert(b.type),Ye=w(b.internalFormat,Ce,de,b.colorSpace),D=b.isVideoTexture!==!0,oe=Z.__version===void 0||J===!0,le=ee.dataReady,ye=E(b,ze);ae(t.TEXTURE_CUBE_MAP,b);let ie;if(Re){D&&oe&&n.texStorage2D(t.TEXTURE_CUBE_MAP,ye,Ye,ze.width,ze.height);for(let k=0;k<6;k++){ie=me[k].mipmaps;for(let Ee=0;Ee<ie.length;Ee++){let Xe=ie[Ee];b.format!==un?Ce!==null?D?le&&n.compressedTexSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee,0,0,Xe.width,Xe.height,Ce,Xe.data):n.compressedTexImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee,Ye,Xe.width,Xe.height,0,Xe.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):D?le&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee,0,0,Xe.width,Xe.height,Ce,de,Xe.data):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee,Ye,Xe.width,Xe.height,0,Ce,de,Xe.data)}}}else{if(ie=b.mipmaps,D&&oe){ie.length>0&&ye++;let k=Dt(me[0]);n.texStorage2D(t.TEXTURE_CUBE_MAP,ye,Ye,k.width,k.height)}for(let k=0;k<6;k++)if(re){D?le&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,0,0,0,me[k].width,me[k].height,Ce,de,me[k].data):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,0,Ye,me[k].width,me[k].height,0,Ce,de,me[k].data);for(let Ee=0;Ee<ie.length;Ee++){let xt=ie[Ee].image[k].image;D?le&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee+1,0,0,xt.width,xt.height,Ce,de,xt.data):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee+1,Ye,xt.width,xt.height,0,Ce,de,xt.data)}}else{D?le&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,0,0,0,Ce,de,me[k]):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,0,Ye,Ce,de,me[k]);for(let Ee=0;Ee<ie.length;Ee++){let Xe=ie[Ee];D?le&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee+1,0,0,Ce,de,Xe.image[k]):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+k,Ee+1,Ye,Ce,de,Xe.image[k])}}}p(b)&&m(t.TEXTURE_CUBE_MAP),Z.__version=ee.version,b.onUpdate&&b.onUpdate(b)}A.__version=b.version}function he(A,b,B,J,ee,Z){let Ie=r.convert(B.format,B.colorSpace),ce=r.convert(B.type),Ae=w(B.internalFormat,Ie,ce,B.colorSpace),Re=i.get(b),re=i.get(B);if(re.__renderTarget=b,!Re.__hasExternalTextures){let me=Math.max(1,b.width>>Z),ze=Math.max(1,b.height>>Z);ee===t.TEXTURE_3D||ee===t.TEXTURE_2D_ARRAY?n.texImage3D(ee,Z,Ae,me,ze,b.depth,0,Ie,ce,null):n.texImage2D(ee,Z,Ae,me,ze,0,Ie,ce,null)}n.bindFramebuffer(t.FRAMEBUFFER,A),Te(b)?a.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,J,ee,re.__webglTexture,0,gt(b)):(ee===t.TEXTURE_2D||ee>=t.TEXTURE_CUBE_MAP_POSITIVE_X&&ee<=t.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&t.framebufferTexture2D(t.FRAMEBUFFER,J,ee,re.__webglTexture,Z),n.bindFramebuffer(t.FRAMEBUFFER,null)}function Le(A,b,B){if(t.bindRenderbuffer(t.RENDERBUFFER,A),b.depthBuffer){let J=b.depthTexture,ee=J&&J.isDepthTexture?J.type:null,Z=_(b.stencilBuffer,ee),Ie=b.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,ce=gt(b);Te(b)?a.renderbufferStorageMultisampleEXT(t.RENDERBUFFER,ce,Z,b.width,b.height):B?t.renderbufferStorageMultisample(t.RENDERBUFFER,ce,Z,b.width,b.height):t.renderbufferStorage(t.RENDERBUFFER,Z,b.width,b.height),t.framebufferRenderbuffer(t.FRAMEBUFFER,Ie,t.RENDERBUFFER,A)}else{let J=b.textures;for(let ee=0;ee<J.length;ee++){let Z=J[ee],Ie=r.convert(Z.format,Z.colorSpace),ce=r.convert(Z.type),Ae=w(Z.internalFormat,Ie,ce,Z.colorSpace),Re=gt(b);B&&Te(b)===!1?t.renderbufferStorageMultisample(t.RENDERBUFFER,Re,Ae,b.width,b.height):Te(b)?a.renderbufferStorageMultisampleEXT(t.RENDERBUFFER,Re,Ae,b.width,b.height):t.renderbufferStorage(t.RENDERBUFFER,Ae,b.width,b.height)}}t.bindRenderbuffer(t.RENDERBUFFER,null)}function _e(A,b){if(b&&b.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(n.bindFramebuffer(t.FRAMEBUFFER,A),!(b.depthTexture&&b.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let J=i.get(b.depthTexture);J.__renderTarget=b,(!J.__webglTexture||b.depthTexture.image.width!==b.width||b.depthTexture.image.height!==b.height)&&(b.depthTexture.image.width=b.width,b.depthTexture.image.height=b.height,b.depthTexture.needsUpdate=!0),Y(b.depthTexture,0);let ee=J.__webglTexture,Z=gt(b);if(b.depthTexture.format===Ys)Te(b)?a.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.TEXTURE_2D,ee,0,Z):t.framebufferTexture2D(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.TEXTURE_2D,ee,0);else if(b.depthTexture.format===or)Te(b)?a.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,t.DEPTH_STENCIL_ATTACHMENT,t.TEXTURE_2D,ee,0,Z):t.framebufferTexture2D(t.FRAMEBUFFER,t.DEPTH_STENCIL_ATTACHMENT,t.TEXTURE_2D,ee,0);else throw new Error("Unknown depthTexture format")}function We(A){let b=i.get(A),B=A.isWebGLCubeRenderTarget===!0;if(b.__boundDepthTexture!==A.depthTexture){let J=A.depthTexture;if(b.__depthDisposeCallback&&b.__depthDisposeCallback(),J){let ee=()=>{delete b.__boundDepthTexture,delete b.__depthDisposeCallback,J.removeEventListener("dispose",ee)};J.addEventListener("dispose",ee),b.__depthDisposeCallback=ee}b.__boundDepthTexture=J}if(A.depthTexture&&!b.__autoAllocateDepthBuffer){if(B)throw new Error("target.depthTexture not supported in Cube render targets");let J=A.texture.mipmaps;J&&J.length>0?_e(b.__webglFramebuffer[0],A):_e(b.__webglFramebuffer,A)}else if(B){b.__webglDepthbuffer=[];for(let J=0;J<6;J++)if(n.bindFramebuffer(t.FRAMEBUFFER,b.__webglFramebuffer[J]),b.__webglDepthbuffer[J]===void 0)b.__webglDepthbuffer[J]=t.createRenderbuffer(),Le(b.__webglDepthbuffer[J],A,!1);else{let ee=A.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,Z=b.__webglDepthbuffer[J];t.bindRenderbuffer(t.RENDERBUFFER,Z),t.framebufferRenderbuffer(t.FRAMEBUFFER,ee,t.RENDERBUFFER,Z)}}else{let J=A.texture.mipmaps;if(J&&J.length>0?n.bindFramebuffer(t.FRAMEBUFFER,b.__webglFramebuffer[0]):n.bindFramebuffer(t.FRAMEBUFFER,b.__webglFramebuffer),b.__webglDepthbuffer===void 0)b.__webglDepthbuffer=t.createRenderbuffer(),Le(b.__webglDepthbuffer,A,!1);else{let ee=A.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,Z=b.__webglDepthbuffer;t.bindRenderbuffer(t.RENDERBUFFER,Z),t.framebufferRenderbuffer(t.FRAMEBUFFER,ee,t.RENDERBUFFER,Z)}}n.bindFramebuffer(t.FRAMEBUFFER,null)}function je(A,b,B){let J=i.get(A);b!==void 0&&he(J.__webglFramebuffer,A,A.texture,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,0),B!==void 0&&We(A)}function C(A){let b=A.texture,B=i.get(A),J=i.get(b);A.addEventListener("dispose",R);let ee=A.textures,Z=A.isWebGLCubeRenderTarget===!0,Ie=ee.length>1;if(Ie||(J.__webglTexture===void 0&&(J.__webglTexture=t.createTexture()),J.__version=b.version,o.memory.textures++),Z){B.__webglFramebuffer=[];for(let ce=0;ce<6;ce++)if(b.mipmaps&&b.mipmaps.length>0){B.__webglFramebuffer[ce]=[];for(let Ae=0;Ae<b.mipmaps.length;Ae++)B.__webglFramebuffer[ce][Ae]=t.createFramebuffer()}else B.__webglFramebuffer[ce]=t.createFramebuffer()}else{if(b.mipmaps&&b.mipmaps.length>0){B.__webglFramebuffer=[];for(let ce=0;ce<b.mipmaps.length;ce++)B.__webglFramebuffer[ce]=t.createFramebuffer()}else B.__webglFramebuffer=t.createFramebuffer();if(Ie)for(let ce=0,Ae=ee.length;ce<Ae;ce++){let Re=i.get(ee[ce]);Re.__webglTexture===void 0&&(Re.__webglTexture=t.createTexture(),o.memory.textures++)}if(A.samples>0&&Te(A)===!1){B.__webglMultisampledFramebuffer=t.createFramebuffer(),B.__webglColorRenderbuffer=[],n.bindFramebuffer(t.FRAMEBUFFER,B.__webglMultisampledFramebuffer);for(let ce=0;ce<ee.length;ce++){let Ae=ee[ce];B.__webglColorRenderbuffer[ce]=t.createRenderbuffer(),t.bindRenderbuffer(t.RENDERBUFFER,B.__webglColorRenderbuffer[ce]);let Re=r.convert(Ae.format,Ae.colorSpace),re=r.convert(Ae.type),me=w(Ae.internalFormat,Re,re,Ae.colorSpace,A.isXRRenderTarget===!0),ze=gt(A);t.renderbufferStorageMultisample(t.RENDERBUFFER,ze,me,A.width,A.height),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+ce,t.RENDERBUFFER,B.__webglColorRenderbuffer[ce])}t.bindRenderbuffer(t.RENDERBUFFER,null),A.depthBuffer&&(B.__webglDepthRenderbuffer=t.createRenderbuffer(),Le(B.__webglDepthRenderbuffer,A,!0)),n.bindFramebuffer(t.FRAMEBUFFER,null)}}if(Z){n.bindTexture(t.TEXTURE_CUBE_MAP,J.__webglTexture),ae(t.TEXTURE_CUBE_MAP,b);for(let ce=0;ce<6;ce++)if(b.mipmaps&&b.mipmaps.length>0)for(let Ae=0;Ae<b.mipmaps.length;Ae++)he(B.__webglFramebuffer[ce][Ae],A,b,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+ce,Ae);else he(B.__webglFramebuffer[ce],A,b,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+ce,0);p(b)&&m(t.TEXTURE_CUBE_MAP),n.unbindTexture()}else if(Ie){for(let ce=0,Ae=ee.length;ce<Ae;ce++){let Re=ee[ce],re=i.get(Re),me=t.TEXTURE_2D;(A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)&&(me=A.isWebGL3DRenderTarget?t.TEXTURE_3D:t.TEXTURE_2D_ARRAY),n.bindTexture(me,re.__webglTexture),ae(me,Re),he(B.__webglFramebuffer,A,Re,t.COLOR_ATTACHMENT0+ce,me,0),p(Re)&&m(me)}n.unbindTexture()}else{let ce=t.TEXTURE_2D;if((A.isWebGL3DRenderTarget||A.isWebGLArrayRenderTarget)&&(ce=A.isWebGL3DRenderTarget?t.TEXTURE_3D:t.TEXTURE_2D_ARRAY),n.bindTexture(ce,J.__webglTexture),ae(ce,b),b.mipmaps&&b.mipmaps.length>0)for(let Ae=0;Ae<b.mipmaps.length;Ae++)he(B.__webglFramebuffer[Ae],A,b,t.COLOR_ATTACHMENT0,ce,Ae);else he(B.__webglFramebuffer,A,b,t.COLOR_ATTACHMENT0,ce,0);p(b)&&m(ce),n.unbindTexture()}A.depthBuffer&&We(A)}function it(A){let b=A.textures;for(let B=0,J=b.length;B<J;B++){let ee=b[B];if(p(ee)){let Z=S(A),Ie=i.get(ee).__webglTexture;n.bindTexture(Z,Ie),m(Z),n.unbindTexture()}}}let Fe=[],Pe=[];function Me(A){if(A.samples>0){if(Te(A)===!1){let b=A.textures,B=A.width,J=A.height,ee=t.COLOR_BUFFER_BIT,Z=A.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,Ie=i.get(A),ce=b.length>1;if(ce)for(let Re=0;Re<b.length;Re++)n.bindFramebuffer(t.FRAMEBUFFER,Ie.__webglMultisampledFramebuffer),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+Re,t.RENDERBUFFER,null),n.bindFramebuffer(t.FRAMEBUFFER,Ie.__webglFramebuffer),t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0+Re,t.TEXTURE_2D,null,0);n.bindFramebuffer(t.READ_FRAMEBUFFER,Ie.__webglMultisampledFramebuffer);let Ae=A.texture.mipmaps;Ae&&Ae.length>0?n.bindFramebuffer(t.DRAW_FRAMEBUFFER,Ie.__webglFramebuffer[0]):n.bindFramebuffer(t.DRAW_FRAMEBUFFER,Ie.__webglFramebuffer);for(let Re=0;Re<b.length;Re++){if(A.resolveDepthBuffer&&(A.depthBuffer&&(ee|=t.DEPTH_BUFFER_BIT),A.stencilBuffer&&A.resolveStencilBuffer&&(ee|=t.STENCIL_BUFFER_BIT)),ce){t.framebufferRenderbuffer(t.READ_FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.RENDERBUFFER,Ie.__webglColorRenderbuffer[Re]);let re=i.get(b[Re]).__webglTexture;t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,re,0)}t.blitFramebuffer(0,0,B,J,0,0,B,J,ee,t.NEAREST),c===!0&&(Fe.length=0,Pe.length=0,Fe.push(t.COLOR_ATTACHMENT0+Re),A.depthBuffer&&A.resolveDepthBuffer===!1&&(Fe.push(Z),Pe.push(Z),t.invalidateFramebuffer(t.DRAW_FRAMEBUFFER,Pe)),t.invalidateFramebuffer(t.READ_FRAMEBUFFER,Fe))}if(n.bindFramebuffer(t.READ_FRAMEBUFFER,null),n.bindFramebuffer(t.DRAW_FRAMEBUFFER,null),ce)for(let Re=0;Re<b.length;Re++){n.bindFramebuffer(t.FRAMEBUFFER,Ie.__webglMultisampledFramebuffer),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+Re,t.RENDERBUFFER,Ie.__webglColorRenderbuffer[Re]);let re=i.get(b[Re]).__webglTexture;n.bindFramebuffer(t.FRAMEBUFFER,Ie.__webglFramebuffer),t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0+Re,t.TEXTURE_2D,re,0)}n.bindFramebuffer(t.DRAW_FRAMEBUFFER,Ie.__webglMultisampledFramebuffer)}else if(A.depthBuffer&&A.resolveDepthBuffer===!1&&c){let b=A.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT;t.invalidateFramebuffer(t.DRAW_FRAMEBUFFER,[b])}}}function gt(A){return Math.min(s.maxSamples,A.samples)}function Te(A){let b=i.get(A);return A.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&b.__useRenderToTexture!==!1}function Ze(A){let b=o.render.frame;u.get(A)!==b&&(u.set(A,b),A.update())}function zt(A,b){let B=A.colorSpace,J=A.format,ee=A.type;return A.isCompressedTexture===!0||A.isVideoTexture===!0||B!==ns&&B!==Wn&&(st.getTransfer(B)===ht?(J!==un||ee!==Hn)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",B)),b}function Dt(A){return typeof HTMLImageElement<"u"&&A instanceof HTMLImageElement?(l.width=A.naturalWidth||A.width,l.height=A.naturalHeight||A.height):typeof VideoFrame<"u"&&A instanceof VideoFrame?(l.width=A.displayWidth,l.height=A.displayHeight):(l.width=A.width,l.height=A.height),l}this.allocateTextureUnit=V,this.resetTextureUnits=O,this.setTexture2D=Y,this.setTexture2DArray=X,this.setTexture3D=te,this.setTextureCube=L,this.rebindTextures=je,this.setupRenderTarget=C,this.updateRenderTargetMipmap=it,this.updateMultisampleRenderTarget=Me,this.setupDepthRenderbuffer=We,this.setupFrameBufferTexture=he,this.useMultisampledRTT=Te}function ug(t,e){function n(i,s=Wn){let r,o=st.getTransfer(s);if(i===Hn)return t.UNSIGNED_BYTE;if(i===xa)return t.UNSIGNED_SHORT_4_4_4_4;if(i===_a)return t.UNSIGNED_SHORT_5_5_5_1;if(i===ul)return t.UNSIGNED_INT_5_9_9_9_REV;if(i===fl)return t.UNSIGNED_INT_10F_11F_11F_REV;if(i===ll)return t.BYTE;if(i===hl)return t.SHORT;if(i===ir)return t.UNSIGNED_SHORT;if(i===ga)return t.INT;if(i===Bi)return t.UNSIGNED_INT;if(i===Gn)return t.FLOAT;if(i===sr)return t.HALF_FLOAT;if(i===dl)return t.ALPHA;if(i===pl)return t.RGB;if(i===un)return t.RGBA;if(i===Ys)return t.DEPTH_COMPONENT;if(i===or)return t.DEPTH_STENCIL;if(i===ba)return t.RED;if(i===ya)return t.RED_INTEGER;if(i===ml)return t.RG;if(i===va)return t.RG_INTEGER;if(i===Ma)return t.RGBA_INTEGER;if(i===Jr||i===jr||i===$r||i===Qr)if(o===ht)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===Jr)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===jr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===$r)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===Qr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===Jr)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===jr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===$r)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===Qr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Sa||i===wa||i===Ea||i===Ta)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Sa)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===wa)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Ea)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Ta)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Aa||i===Ra||i===Ca)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Aa||i===Ra)return o===ht?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Ca)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(i===Ia||i===Pa||i===Da||i===La||i===Ua||i===Na||i===Fa||i===Oa||i===Ba||i===za||i===Va||i===Ha||i===Ga||i===Wa)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Ia)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Pa)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Da)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===La)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Ua)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Na)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Fa)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Oa)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Ba)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===za)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Va)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===Ha)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Ga)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Wa)return o===ht?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Xa||i===qa||i===Ya)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===Xa)return o===ht?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===qa)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===Ya)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Za||i===Ka||i===Ja||i===ja)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===Za)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Ka)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===Ja)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===ja)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===rr?t.UNSIGNED_INT_24_8:t[i]!==void 0?t[i]:null}return{convert:n}}var fg=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,dg=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Ol=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,n){if(this.texture===null){let i=new Vr(e.texture);(e.depthNear!==n.depthNear||e.depthFar!==n.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let n=e.cameras[0].viewport,i=new Vn({vertexShader:fg,fragmentShader:dg,uniforms:{depthColor:{value:this.texture},depthWidth:{value:n.z},depthHeight:{value:n.w}}});this.mesh=new Ut(new os(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Bl=class extends Yn{constructor(e,n){super();let i=this,s=null,r=1,o=null,a="local-floor",c=1,l=null,u=null,h=null,f=null,d=null,g=null,x=typeof XRWebGLBinding<"u",p=new Ol,m={},S=n.getContextAttributes(),w=null,_=null,E=[],T=[],R=new Ve,I=null,M=new Kt;M.viewport=new At;let y=new Kt;y.viewport=new At;let P=[M,y],O=new sa,V=null,q=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(H){let j=E[H];return j===void 0&&(j=new Qs,E[H]=j),j.getTargetRaySpace()},this.getControllerGrip=function(H){let j=E[H];return j===void 0&&(j=new Qs,E[H]=j),j.getGripSpace()},this.getHand=function(H){let j=E[H];return j===void 0&&(j=new Qs,E[H]=j),j.getHandSpace()};function Y(H){let j=T.indexOf(H.inputSource);if(j===-1)return;let he=E[j];he!==void 0&&(he.update(H.inputSource,H.frame,l||o),he.dispatchEvent({type:H.type,data:H.inputSource}))}function X(){s.removeEventListener("select",Y),s.removeEventListener("selectstart",Y),s.removeEventListener("selectend",Y),s.removeEventListener("squeeze",Y),s.removeEventListener("squeezestart",Y),s.removeEventListener("squeezeend",Y),s.removeEventListener("end",X),s.removeEventListener("inputsourceschange",te);for(let H=0;H<E.length;H++){let j=T[H];j!==null&&(T[H]=null,E[H].disconnect(j))}V=null,q=null,p.reset();for(let H in m)delete m[H];e.setRenderTarget(w),d=null,f=null,h=null,s=null,_=null,xe.stop(),i.isPresenting=!1,e.setPixelRatio(I),e.setSize(R.width,R.height,!1),i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(H){r=H,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(H){a=H,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return l||o},this.setReferenceSpace=function(H){l=H},this.getBaseLayer=function(){return f!==null?f:d},this.getBinding=function(){return h===null&&x&&(h=new XRWebGLBinding(s,n)),h},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(H){if(s=H,s!==null){if(w=e.getRenderTarget(),s.addEventListener("select",Y),s.addEventListener("selectstart",Y),s.addEventListener("selectend",Y),s.addEventListener("squeeze",Y),s.addEventListener("squeezestart",Y),s.addEventListener("squeezeend",Y),s.addEventListener("end",X),s.addEventListener("inputsourceschange",te),S.xrCompatible!==!0&&await n.makeXRCompatible(),I=e.getPixelRatio(),e.getSize(R),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let he=null,Le=null,_e=null;S.depth&&(_e=S.stencil?n.DEPTH24_STENCIL8:n.DEPTH_COMPONENT24,he=S.stencil?or:Ys,Le=S.stencil?rr:Bi);let We={colorFormat:n.RGBA8,depthFormat:_e,scaleFactor:r};h=this.getBinding(),f=h.createProjectionLayer(We),s.updateRenderState({layers:[f]}),e.setPixelRatio(1),e.setSize(f.textureWidth,f.textureHeight,!1),_=new Zn(f.textureWidth,f.textureHeight,{format:un,type:Hn,depthTexture:new zr(f.textureWidth,f.textureHeight,Le,void 0,void 0,void 0,void 0,void 0,void 0,he),stencilBuffer:S.stencil,colorSpace:e.outputColorSpace,samples:S.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1})}else{let he={antialias:S.antialias,alpha:!0,depth:S.depth,stencil:S.stencil,framebufferScaleFactor:r};d=new XRWebGLLayer(s,n,he),s.updateRenderState({baseLayer:d}),e.setPixelRatio(1),e.setSize(d.framebufferWidth,d.framebufferHeight,!1),_=new Zn(d.framebufferWidth,d.framebufferHeight,{format:un,type:Hn,colorSpace:e.outputColorSpace,stencilBuffer:S.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1})}_.isXRRenderTarget=!0,this.setFoveation(c),l=null,o=await s.requestReferenceSpace(a),xe.setContext(s),xe.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return p.getDepthTexture()};function te(H){for(let j=0;j<H.removed.length;j++){let he=H.removed[j],Le=T.indexOf(he);Le>=0&&(T[Le]=null,E[Le].disconnect(he))}for(let j=0;j<H.added.length;j++){let he=H.added[j],Le=T.indexOf(he);if(Le===-1){for(let We=0;We<E.length;We++)if(We>=T.length){T.push(he),Le=We;break}else if(T[We]===null){T[We]=he,Le=We;break}if(Le===-1)break}let _e=E[Le];_e&&_e.connect(he)}}let L=new U,$=new U;function Q(H,j,he){L.setFromMatrixPosition(j.matrixWorld),$.setFromMatrixPosition(he.matrixWorld);let Le=L.distanceTo($),_e=j.projectionMatrix.elements,We=he.projectionMatrix.elements,je=_e[14]/(_e[10]-1),C=_e[14]/(_e[10]+1),it=(_e[9]+1)/_e[5],Fe=(_e[9]-1)/_e[5],Pe=(_e[8]-1)/_e[0],Me=(We[8]+1)/We[0],gt=je*Pe,Te=je*Me,Ze=Le/(-Pe+Me),zt=Ze*-Pe;if(j.matrixWorld.decompose(H.position,H.quaternion,H.scale),H.translateX(zt),H.translateZ(Ze),H.matrixWorld.compose(H.position,H.quaternion,H.scale),H.matrixWorldInverse.copy(H.matrixWorld).invert(),_e[10]===-1)H.projectionMatrix.copy(j.projectionMatrix),H.projectionMatrixInverse.copy(j.projectionMatrixInverse);else{let Dt=je+Ze,A=C+Ze,b=gt-zt,B=Te+(Le-zt),J=it*C/A*Dt,ee=Fe*C/A*Dt;H.projectionMatrix.makePerspective(b,B,J,ee,Dt,A),H.projectionMatrixInverse.copy(H.projectionMatrix).invert()}}function W(H,j){j===null?H.matrixWorld.copy(H.matrix):H.matrixWorld.multiplyMatrices(j.matrixWorld,H.matrix),H.matrixWorldInverse.copy(H.matrixWorld).invert()}this.updateCamera=function(H){if(s===null)return;let j=H.near,he=H.far;p.texture!==null&&(p.depthNear>0&&(j=p.depthNear),p.depthFar>0&&(he=p.depthFar)),O.near=y.near=M.near=j,O.far=y.far=M.far=he,(V!==O.near||q!==O.far)&&(s.updateRenderState({depthNear:O.near,depthFar:O.far}),V=O.near,q=O.far),O.layers.mask=H.layers.mask|6,M.layers.mask=O.layers.mask&3,y.layers.mask=O.layers.mask&5;let Le=H.parent,_e=O.cameras;W(O,Le);for(let We=0;We<_e.length;We++)W(_e[We],Le);_e.length===2?Q(O,M,y):O.projectionMatrix.copy(M.projectionMatrix),ae(H,O,Le)};function ae(H,j,he){he===null?H.matrix.copy(j.matrixWorld):(H.matrix.copy(he.matrixWorld),H.matrix.invert(),H.matrix.multiply(j.matrixWorld)),H.matrix.decompose(H.position,H.quaternion,H.scale),H.updateMatrixWorld(!0),H.projectionMatrix.copy(j.projectionMatrix),H.projectionMatrixInverse.copy(j.projectionMatrixInverse),H.isPerspectiveCamera&&(H.fov=Ks*2*Math.atan(1/H.projectionMatrix.elements[5]),H.zoom=1)}this.getCamera=function(){return O},this.getFoveation=function(){if(!(f===null&&d===null))return c},this.setFoveation=function(H){c=H,f!==null&&(f.fixedFoveation=H),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=H)},this.hasDepthSensing=function(){return p.texture!==null},this.getDepthSensingMesh=function(){return p.getMesh(O)},this.getCameraTexture=function(H){return m[H]};let ge=null;function we(H,j){if(u=j.getViewerPose(l||o),g=j,u!==null){let he=u.views;d!==null&&(e.setRenderTargetFramebuffer(_,d.framebuffer),e.setRenderTarget(_));let Le=!1;he.length!==O.cameras.length&&(O.cameras.length=0,Le=!0);for(let C=0;C<he.length;C++){let it=he[C],Fe=null;if(d!==null)Fe=d.getViewport(it);else{let Me=h.getViewSubImage(f,it);Fe=Me.viewport,C===0&&(e.setRenderTargetTextures(_,Me.colorTexture,Me.depthStencilTexture),e.setRenderTarget(_))}let Pe=P[C];Pe===void 0&&(Pe=new Kt,Pe.layers.enable(C),Pe.viewport=new At,P[C]=Pe),Pe.matrix.fromArray(it.transform.matrix),Pe.matrix.decompose(Pe.position,Pe.quaternion,Pe.scale),Pe.projectionMatrix.fromArray(it.projectionMatrix),Pe.projectionMatrixInverse.copy(Pe.projectionMatrix).invert(),Pe.viewport.set(Fe.x,Fe.y,Fe.width,Fe.height),C===0&&(O.matrix.copy(Pe.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),Le===!0&&O.cameras.push(Pe)}let _e=s.enabledFeatures;if(_e&&_e.includes("depth-sensing")&&s.depthUsage=="gpu-optimized"&&x){h=i.getBinding();let C=h.getDepthInformation(he[0]);C&&C.isValid&&C.texture&&p.init(C,s.renderState)}if(_e&&_e.includes("camera-access")&&x){e.state.unbindTexture(),h=i.getBinding();for(let C=0;C<he.length;C++){let it=he[C].camera;if(it){let Fe=m[it];Fe||(Fe=new Vr,m[it]=Fe);let Pe=h.getCameraImage(it);Fe.sourceTexture=Pe}}}}for(let he=0;he<E.length;he++){let Le=T[he],_e=E[he];Le!==null&&_e!==void 0&&_e.update(Le,j,l||o)}ge&&ge(H,j),j.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:j}),g=null}let xe=new cf;xe.setAnimationLoop(we),this.setAnimationLoop=function(H){ge=H},this.dispose=function(){}}},ds=new Sn,pg=new ot;function mg(t,e){function n(p,m){p.matrixAutoUpdate===!0&&p.updateMatrix(),m.value.copy(p.matrix)}function i(p,m){m.color.getRGB(p.fogColor.value,vl(t)),m.isFog?(p.fogNear.value=m.near,p.fogFar.value=m.far):m.isFogExp2&&(p.fogDensity.value=m.density)}function s(p,m,S,w,_){m.isMeshBasicMaterial||m.isMeshLambertMaterial?r(p,m):m.isMeshToonMaterial?(r(p,m),h(p,m)):m.isMeshPhongMaterial?(r(p,m),u(p,m)):m.isMeshStandardMaterial?(r(p,m),f(p,m),m.isMeshPhysicalMaterial&&d(p,m,_)):m.isMeshMatcapMaterial?(r(p,m),g(p,m)):m.isMeshDepthMaterial?r(p,m):m.isMeshDistanceMaterial?(r(p,m),x(p,m)):m.isMeshNormalMaterial?r(p,m):m.isLineBasicMaterial?(o(p,m),m.isLineDashedMaterial&&a(p,m)):m.isPointsMaterial?c(p,m,S,w):m.isSpriteMaterial?l(p,m):m.isShadowMaterial?(p.color.value.copy(m.color),p.opacity.value=m.opacity):m.isShaderMaterial&&(m.uniformsNeedUpdate=!1)}function r(p,m){p.opacity.value=m.opacity,m.color&&p.diffuse.value.copy(m.color),m.emissive&&p.emissive.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity),m.map&&(p.map.value=m.map,n(m.map,p.mapTransform)),m.alphaMap&&(p.alphaMap.value=m.alphaMap,n(m.alphaMap,p.alphaMapTransform)),m.bumpMap&&(p.bumpMap.value=m.bumpMap,n(m.bumpMap,p.bumpMapTransform),p.bumpScale.value=m.bumpScale,m.side===on&&(p.bumpScale.value*=-1)),m.normalMap&&(p.normalMap.value=m.normalMap,n(m.normalMap,p.normalMapTransform),p.normalScale.value.copy(m.normalScale),m.side===on&&p.normalScale.value.negate()),m.displacementMap&&(p.displacementMap.value=m.displacementMap,n(m.displacementMap,p.displacementMapTransform),p.displacementScale.value=m.displacementScale,p.displacementBias.value=m.displacementBias),m.emissiveMap&&(p.emissiveMap.value=m.emissiveMap,n(m.emissiveMap,p.emissiveMapTransform)),m.specularMap&&(p.specularMap.value=m.specularMap,n(m.specularMap,p.specularMapTransform)),m.alphaTest>0&&(p.alphaTest.value=m.alphaTest);let S=e.get(m),w=S.envMap,_=S.envMapRotation;w&&(p.envMap.value=w,ds.copy(_),ds.x*=-1,ds.y*=-1,ds.z*=-1,w.isCubeTexture&&w.isRenderTargetTexture===!1&&(ds.y*=-1,ds.z*=-1),p.envMapRotation.value.setFromMatrix4(pg.makeRotationFromEuler(ds)),p.flipEnvMap.value=w.isCubeTexture&&w.isRenderTargetTexture===!1?-1:1,p.reflectivity.value=m.reflectivity,p.ior.value=m.ior,p.refractionRatio.value=m.refractionRatio),m.lightMap&&(p.lightMap.value=m.lightMap,p.lightMapIntensity.value=m.lightMapIntensity,n(m.lightMap,p.lightMapTransform)),m.aoMap&&(p.aoMap.value=m.aoMap,p.aoMapIntensity.value=m.aoMapIntensity,n(m.aoMap,p.aoMapTransform))}function o(p,m){p.diffuse.value.copy(m.color),p.opacity.value=m.opacity,m.map&&(p.map.value=m.map,n(m.map,p.mapTransform))}function a(p,m){p.dashSize.value=m.dashSize,p.totalSize.value=m.dashSize+m.gapSize,p.scale.value=m.scale}function c(p,m,S,w){p.diffuse.value.copy(m.color),p.opacity.value=m.opacity,p.size.value=m.size*S,p.scale.value=w*.5,m.map&&(p.map.value=m.map,n(m.map,p.uvTransform)),m.alphaMap&&(p.alphaMap.value=m.alphaMap,n(m.alphaMap,p.alphaMapTransform)),m.alphaTest>0&&(p.alphaTest.value=m.alphaTest)}function l(p,m){p.diffuse.value.copy(m.color),p.opacity.value=m.opacity,p.rotation.value=m.rotation,m.map&&(p.map.value=m.map,n(m.map,p.mapTransform)),m.alphaMap&&(p.alphaMap.value=m.alphaMap,n(m.alphaMap,p.alphaMapTransform)),m.alphaTest>0&&(p.alphaTest.value=m.alphaTest)}function u(p,m){p.specular.value.copy(m.specular),p.shininess.value=Math.max(m.shininess,1e-4)}function h(p,m){m.gradientMap&&(p.gradientMap.value=m.gradientMap)}function f(p,m){p.metalness.value=m.metalness,m.metalnessMap&&(p.metalnessMap.value=m.metalnessMap,n(m.metalnessMap,p.metalnessMapTransform)),p.roughness.value=m.roughness,m.roughnessMap&&(p.roughnessMap.value=m.roughnessMap,n(m.roughnessMap,p.roughnessMapTransform)),m.envMap&&(p.envMapIntensity.value=m.envMapIntensity)}function d(p,m,S){p.ior.value=m.ior,m.sheen>0&&(p.sheenColor.value.copy(m.sheenColor).multiplyScalar(m.sheen),p.sheenRoughness.value=m.sheenRoughness,m.sheenColorMap&&(p.sheenColorMap.value=m.sheenColorMap,n(m.sheenColorMap,p.sheenColorMapTransform)),m.sheenRoughnessMap&&(p.sheenRoughnessMap.value=m.sheenRoughnessMap,n(m.sheenRoughnessMap,p.sheenRoughnessMapTransform))),m.clearcoat>0&&(p.clearcoat.value=m.clearcoat,p.clearcoatRoughness.value=m.clearcoatRoughness,m.clearcoatMap&&(p.clearcoatMap.value=m.clearcoatMap,n(m.clearcoatMap,p.clearcoatMapTransform)),m.clearcoatRoughnessMap&&(p.clearcoatRoughnessMap.value=m.clearcoatRoughnessMap,n(m.clearcoatRoughnessMap,p.clearcoatRoughnessMapTransform)),m.clearcoatNormalMap&&(p.clearcoatNormalMap.value=m.clearcoatNormalMap,n(m.clearcoatNormalMap,p.clearcoatNormalMapTransform),p.clearcoatNormalScale.value.copy(m.clearcoatNormalScale),m.side===on&&p.clearcoatNormalScale.value.negate())),m.dispersion>0&&(p.dispersion.value=m.dispersion),m.iridescence>0&&(p.iridescence.value=m.iridescence,p.iridescenceIOR.value=m.iridescenceIOR,p.iridescenceThicknessMinimum.value=m.iridescenceThicknessRange[0],p.iridescenceThicknessMaximum.value=m.iridescenceThicknessRange[1],m.iridescenceMap&&(p.iridescenceMap.value=m.iridescenceMap,n(m.iridescenceMap,p.iridescenceMapTransform)),m.iridescenceThicknessMap&&(p.iridescenceThicknessMap.value=m.iridescenceThicknessMap,n(m.iridescenceThicknessMap,p.iridescenceThicknessMapTransform))),m.transmission>0&&(p.transmission.value=m.transmission,p.transmissionSamplerMap.value=S.texture,p.transmissionSamplerSize.value.set(S.width,S.height),m.transmissionMap&&(p.transmissionMap.value=m.transmissionMap,n(m.transmissionMap,p.transmissionMapTransform)),p.thickness.value=m.thickness,m.thicknessMap&&(p.thicknessMap.value=m.thicknessMap,n(m.thicknessMap,p.thicknessMapTransform)),p.attenuationDistance.value=m.attenuationDistance,p.attenuationColor.value.copy(m.attenuationColor)),m.anisotropy>0&&(p.anisotropyVector.value.set(m.anisotropy*Math.cos(m.anisotropyRotation),m.anisotropy*Math.sin(m.anisotropyRotation)),m.anisotropyMap&&(p.anisotropyMap.value=m.anisotropyMap,n(m.anisotropyMap,p.anisotropyMapTransform))),p.specularIntensity.value=m.specularIntensity,p.specularColor.value.copy(m.specularColor),m.specularColorMap&&(p.specularColorMap.value=m.specularColorMap,n(m.specularColorMap,p.specularColorMapTransform)),m.specularIntensityMap&&(p.specularIntensityMap.value=m.specularIntensityMap,n(m.specularIntensityMap,p.specularIntensityMapTransform))}function g(p,m){m.matcap&&(p.matcap.value=m.matcap)}function x(p,m){let S=e.get(m).light;p.referencePosition.value.setFromMatrixPosition(S.matrixWorld),p.nearDistance.value=S.shadow.camera.near,p.farDistance.value=S.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function gg(t,e,n,i){let s={},r={},o=[],a=t.getParameter(t.MAX_UNIFORM_BUFFER_BINDINGS);function c(S,w){let _=w.program;i.uniformBlockBinding(S,_)}function l(S,w){let _=s[S.id];_===void 0&&(g(S),_=u(S),s[S.id]=_,S.addEventListener("dispose",p));let E=w.program;i.updateUBOMapping(S,E);let T=e.render.frame;r[S.id]!==T&&(f(S),r[S.id]=T)}function u(S){let w=h();S.__bindingPointIndex=w;let _=t.createBuffer(),E=S.__size,T=S.usage;return t.bindBuffer(t.UNIFORM_BUFFER,_),t.bufferData(t.UNIFORM_BUFFER,E,T),t.bindBuffer(t.UNIFORM_BUFFER,null),t.bindBufferBase(t.UNIFORM_BUFFER,w,_),_}function h(){for(let S=0;S<a;S++)if(o.indexOf(S)===-1)return o.push(S),S;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function f(S){let w=s[S.id],_=S.uniforms,E=S.__cache;t.bindBuffer(t.UNIFORM_BUFFER,w);for(let T=0,R=_.length;T<R;T++){let I=Array.isArray(_[T])?_[T]:[_[T]];for(let M=0,y=I.length;M<y;M++){let P=I[M];if(d(P,T,M,E)===!0){let O=P.__offset,V=Array.isArray(P.value)?P.value:[P.value],q=0;for(let Y=0;Y<V.length;Y++){let X=V[Y],te=x(X);typeof X=="number"||typeof X=="boolean"?(P.__data[0]=X,t.bufferSubData(t.UNIFORM_BUFFER,O+q,P.__data)):X.isMatrix3?(P.__data[0]=X.elements[0],P.__data[1]=X.elements[1],P.__data[2]=X.elements[2],P.__data[3]=0,P.__data[4]=X.elements[3],P.__data[5]=X.elements[4],P.__data[6]=X.elements[5],P.__data[7]=0,P.__data[8]=X.elements[6],P.__data[9]=X.elements[7],P.__data[10]=X.elements[8],P.__data[11]=0):(X.toArray(P.__data,q),q+=te.storage/Float32Array.BYTES_PER_ELEMENT)}t.bufferSubData(t.UNIFORM_BUFFER,O,P.__data)}}}t.bindBuffer(t.UNIFORM_BUFFER,null)}function d(S,w,_,E){let T=S.value,R=w+"_"+_;if(E[R]===void 0)return typeof T=="number"||typeof T=="boolean"?E[R]=T:E[R]=T.clone(),!0;{let I=E[R];if(typeof T=="number"||typeof T=="boolean"){if(I!==T)return E[R]=T,!0}else if(I.equals(T)===!1)return I.copy(T),!0}return!1}function g(S){let w=S.uniforms,_=0,E=16;for(let R=0,I=w.length;R<I;R++){let M=Array.isArray(w[R])?w[R]:[w[R]];for(let y=0,P=M.length;y<P;y++){let O=M[y],V=Array.isArray(O.value)?O.value:[O.value];for(let q=0,Y=V.length;q<Y;q++){let X=V[q],te=x(X),L=_%E,$=L%te.boundary,Q=L+$;_+=$,Q!==0&&E-Q<te.storage&&(_+=E-Q),O.__data=new Float32Array(te.storage/Float32Array.BYTES_PER_ELEMENT),O.__offset=_,_+=te.storage}}}let T=_%E;return T>0&&(_+=E-T),S.__size=_,S.__cache={},this}function x(S){let w={boundary:0,storage:0};return typeof S=="number"||typeof S=="boolean"?(w.boundary=4,w.storage=4):S.isVector2?(w.boundary=8,w.storage=8):S.isVector3||S.isColor?(w.boundary=16,w.storage=12):S.isVector4?(w.boundary=16,w.storage=16):S.isMatrix3?(w.boundary=48,w.storage=48):S.isMatrix4?(w.boundary=64,w.storage=64):S.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",S),w}function p(S){let w=S.target;w.removeEventListener("dispose",p);let _=o.indexOf(w.__bindingPointIndex);o.splice(_,1),t.deleteBuffer(s[w.id]),delete s[w.id],delete r[w.id]}function m(){for(let S in s)t.deleteBuffer(s[S]);o=[],s={},r={}}return{bind:c,update:l,dispose:m}}var nc=class{constructor(e={}){let{canvas:n=Lu(),context:i=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:c=!0,preserveDrawingBuffer:l=!1,powerPreference:u="default",failIfMajorPerformanceCaveat:h=!1,reversedDepthBuffer:f=!1}=e;this.isWebGLRenderer=!0;let d;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");d=i.getContextAttributes().alpha}else d=o;let g=new Uint32Array(4),x=new Int32Array(4),p=null,m=null,S=[],w=[];this.domElement=n,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=mi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let _=this,E=!1;this._outputColorSpace=sn;let T=0,R=0,I=null,M=-1,y=null,P=new At,O=new At,V=null,q=new Ke(0),Y=0,X=n.width,te=n.height,L=1,$=null,Q=null,W=new At(0,0,X,te),ae=new At(0,0,X,te),ge=!1,we=new ks,xe=!1,H=!1,j=new ot,he=new U,Le=new At,_e={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},We=!1;function je(){return I===null?L:1}let C=i;function it(v,N){return n.getContext(v,N)}try{let v={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:c,preserveDrawingBuffer:l,powerPreference:u,failIfMajorPerformanceCaveat:h};if("setAttribute"in n&&n.setAttribute("data-engine",`three.js r${"180"}`),n.addEventListener("webglcontextlost",le,!1),n.addEventListener("webglcontextrestored",ye,!1),n.addEventListener("webglcontextcreationerror",ie,!1),C===null){let N="webgl2";if(C=it(N,v),C===null)throw it(N)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(v){throw console.error("THREE.WebGLRenderer: "+v.message),v}let Fe,Pe,Me,gt,Te,Ze,zt,Dt,A,b,B,J,ee,Z,Ie,ce,Ae,Re,re,me,ze,Ce,de,Ye;function D(){Fe=new Um(C),Fe.init(),Ce=new ug(C,Fe),Pe=new Am(C,Fe,e,Ce),Me=new lg(C,Fe),Pe.reversedDepthBuffer&&f&&Me.buffers.depth.setReversed(!0),gt=new Om(C),Te=new j0,Ze=new hg(C,Fe,Me,Te,Pe,Ce,gt),zt=new Cm(_),Dt=new Lm(_),A=new Wd(C),de=new Em(C,A),b=new Nm(C,A,gt,de),B=new zm(C,b,A,gt),re=new Bm(C,Pe,Ze),ce=new Rm(Te),J=new J0(_,zt,Dt,Fe,Pe,de,ce),ee=new mg(_,Te),Z=new Q0,Ie=new sg(Fe),Re=new wm(_,zt,Dt,Me,B,d,c),Ae=new ag(_,B,Pe),Ye=new gg(C,gt,Pe,Me),me=new Tm(C,Fe,gt),ze=new Fm(C,Fe,gt),gt.programs=J.programs,_.capabilities=Pe,_.extensions=Fe,_.properties=Te,_.renderLists=Z,_.shadowMap=Ae,_.state=Me,_.info=gt}D();let oe=new Bl(_,C);this.xr=oe,this.getContext=function(){return C},this.getContextAttributes=function(){return C.getContextAttributes()},this.forceContextLoss=function(){let v=Fe.get("WEBGL_lose_context");v&&v.loseContext()},this.forceContextRestore=function(){let v=Fe.get("WEBGL_lose_context");v&&v.restoreContext()},this.getPixelRatio=function(){return L},this.setPixelRatio=function(v){v!==void 0&&(L=v,this.setSize(X,te,!1))},this.getSize=function(v){return v.set(X,te)},this.setSize=function(v,N,z=!0){if(oe.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}X=v,te=N,n.width=Math.floor(v*L),n.height=Math.floor(N*L),z===!0&&(n.style.width=v+"px",n.style.height=N+"px"),this.setViewport(0,0,v,N)},this.getDrawingBufferSize=function(v){return v.set(X*L,te*L).floor()},this.setDrawingBufferSize=function(v,N,z){X=v,te=N,L=z,n.width=Math.floor(v*z),n.height=Math.floor(N*z),this.setViewport(0,0,v,N)},this.getCurrentViewport=function(v){return v.copy(P)},this.getViewport=function(v){return v.copy(W)},this.setViewport=function(v,N,z,G){v.isVector4?W.set(v.x,v.y,v.z,v.w):W.set(v,N,z,G),Me.viewport(P.copy(W).multiplyScalar(L).round())},this.getScissor=function(v){return v.copy(ae)},this.setScissor=function(v,N,z,G){v.isVector4?ae.set(v.x,v.y,v.z,v.w):ae.set(v,N,z,G),Me.scissor(O.copy(ae).multiplyScalar(L).round())},this.getScissorTest=function(){return ge},this.setScissorTest=function(v){Me.setScissorTest(ge=v)},this.setOpaqueSort=function(v){$=v},this.setTransparentSort=function(v){Q=v},this.getClearColor=function(v){return v.copy(Re.getClearColor())},this.setClearColor=function(){Re.setClearColor(...arguments)},this.getClearAlpha=function(){return Re.getClearAlpha()},this.setClearAlpha=function(){Re.setClearAlpha(...arguments)},this.clear=function(v=!0,N=!0,z=!0){let G=0;if(v){let F=!1;if(I!==null){let se=I.texture.format;F=se===Ma||se===va||se===ya}if(F){let se=I.texture.type,pe=se===Hn||se===Bi||se===ir||se===rr||se===xa||se===_a,Se=Re.getClearColor(),be=Re.getClearAlpha(),Be=Se.r,He=Se.g,Ue=Se.b;pe?(g[0]=Be,g[1]=He,g[2]=Ue,g[3]=be,C.clearBufferuiv(C.COLOR,0,g)):(x[0]=Be,x[1]=He,x[2]=Ue,x[3]=be,C.clearBufferiv(C.COLOR,0,x))}else G|=C.COLOR_BUFFER_BIT}N&&(G|=C.DEPTH_BUFFER_BIT),z&&(G|=C.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),C.clear(G)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){n.removeEventListener("webglcontextlost",le,!1),n.removeEventListener("webglcontextrestored",ye,!1),n.removeEventListener("webglcontextcreationerror",ie,!1),Re.dispose(),Z.dispose(),Ie.dispose(),Te.dispose(),zt.dispose(),Dt.dispose(),B.dispose(),de.dispose(),Ye.dispose(),J.dispose(),oe.dispose(),oe.removeEventListener("sessionstart",Xn),oe.removeEventListener("sessionend",yh),Yi.stop()};function le(v){v.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),E=!0}function ye(){console.log("THREE.WebGLRenderer: Context Restored."),E=!1;let v=gt.autoReset,N=Ae.enabled,z=Ae.autoUpdate,G=Ae.needsUpdate,F=Ae.type;D(),gt.autoReset=v,Ae.enabled=N,Ae.autoUpdate=z,Ae.needsUpdate=G,Ae.type=F}function ie(v){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",v.statusMessage)}function k(v){let N=v.target;N.removeEventListener("dispose",k),Ee(N)}function Ee(v){Xe(v),Te.remove(v)}function Xe(v){let N=Te.get(v).programs;N!==void 0&&(N.forEach(function(z){J.releaseProgram(z)}),v.isShaderMaterial&&J.releaseShaderCache(v))}this.renderBufferDirect=function(v,N,z,G,F,se){N===null&&(N=_e);let pe=F.isMesh&&F.matrixWorld.determinant()<0,Se=Wf(v,N,z,G,F);Me.setMaterial(G,pe);let be=z.index,Be=1;if(G.wireframe===!0){if(be=b.getWireframeAttribute(z),be===void 0)return;Be=2}let He=z.drawRange,Ue=z.attributes.position,ke=He.start*Be,ut=(He.start+He.count)*Be;se!==null&&(ke=Math.max(ke,se.start*Be),ut=Math.min(ut,(se.start+se.count)*Be)),be!==null?(ke=Math.max(ke,0),ut=Math.min(ut,be.count)):Ue!=null&&(ke=Math.max(ke,0),ut=Math.min(ut,Ue.count));let It=ut-ke;if(It<0||It===1/0)return;de.setup(F,G,Se,z,be);let vt,mt=me;if(be!==null&&(vt=A.get(be),mt=ze,mt.setIndex(vt)),F.isMesh)G.wireframe===!0?(Me.setLineWidth(G.wireframeLinewidth*je()),mt.setMode(C.LINES)):mt.setMode(C.TRIANGLES);else if(F.isLine){let Oe=G.linewidth;Oe===void 0&&(Oe=1),Me.setLineWidth(Oe*je()),F.isLineSegments?mt.setMode(C.LINES):F.isLineLoop?mt.setMode(C.LINE_LOOP):mt.setMode(C.LINE_STRIP)}else F.isPoints?mt.setMode(C.POINTS):F.isSprite&&mt.setMode(C.TRIANGLES);if(F.isBatchedMesh)if(F._multiDrawInstances!==null)Js("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),mt.renderMultiDrawInstances(F._multiDrawStarts,F._multiDrawCounts,F._multiDrawCount,F._multiDrawInstances);else if(Fe.get("WEBGL_multi_draw"))mt.renderMultiDraw(F._multiDrawStarts,F._multiDrawCounts,F._multiDrawCount);else{let Oe=F._multiDrawStarts,Et=F._multiDrawCounts,rt=F._multiDrawCount,_n=be?A.get(be).bytesPerElement:1,Rs=Te.get(G).currentProgram.getUniforms();for(let bn=0;bn<rt;bn++)Rs.setValue(C,"_gl_DrawID",bn),mt.render(Oe[bn]/_n,Et[bn])}else if(F.isInstancedMesh)mt.renderInstances(ke,It,F.count);else if(z.isInstancedBufferGeometry){let Oe=z._maxInstanceCount!==void 0?z._maxInstanceCount:1/0,Et=Math.min(z.instanceCount,Oe);mt.renderInstances(ke,It,Et)}else mt.render(ke,It)};function xt(v,N,z){v.transparent===!0&&v.side===Ln&&v.forceSinglePass===!1?(v.side=on,v.needsUpdate=!0,_o(v,N,z),v.side=ui,v.needsUpdate=!0,_o(v,N,z),v.side=Ln):_o(v,N,z)}this.compile=function(v,N,z=null){z===null&&(z=v),m=Ie.get(z),m.init(N),w.push(m),z.traverseVisible(function(F){F.isLight&&F.layers.test(N.layers)&&(m.pushLight(F),F.castShadow&&m.pushShadow(F))}),v!==z&&v.traverseVisible(function(F){F.isLight&&F.layers.test(N.layers)&&(m.pushLight(F),F.castShadow&&m.pushShadow(F))}),m.setupLights();let G=new Set;return v.traverse(function(F){if(!(F.isMesh||F.isPoints||F.isLine||F.isSprite))return;let se=F.material;if(se)if(Array.isArray(se))for(let pe=0;pe<se.length;pe++){let Se=se[pe];xt(Se,z,F),G.add(Se)}else xt(se,z,F),G.add(se)}),m=w.pop(),G},this.compileAsync=function(v,N,z=null){let G=this.compile(v,N,z);return new Promise(F=>{function se(){if(G.forEach(function(pe){Te.get(pe).currentProgram.isReady()&&G.delete(pe)}),G.size===0){F(v);return}setTimeout(se,10)}Fe.get("KHR_parallel_shader_compile")!==null?se():setTimeout(se,10)})};let ct=null;function ii(v){ct&&ct(v)}function Xn(){Yi.stop()}function yh(){Yi.start()}let Yi=new cf;Yi.setAnimationLoop(ii),typeof self<"u"&&Yi.setContext(self),this.setAnimationLoop=function(v){ct=v,oe.setAnimationLoop(v),v===null?Yi.stop():Yi.start()},oe.addEventListener("sessionstart",Xn),oe.addEventListener("sessionend",yh),this.render=function(v,N){if(N!==void 0&&N.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(E===!0)return;if(v.matrixWorldAutoUpdate===!0&&v.updateMatrixWorld(),N.parent===null&&N.matrixWorldAutoUpdate===!0&&N.updateMatrixWorld(),oe.enabled===!0&&oe.isPresenting===!0&&(oe.cameraAutoUpdate===!0&&oe.updateCamera(N),N=oe.getCamera()),v.isScene===!0&&v.onBeforeRender(_,v,N,I),m=Ie.get(v,w.length),m.init(N),w.push(m),j.multiplyMatrices(N.projectionMatrix,N.matrixWorldInverse),we.setFromProjectionMatrix(j,Bn,N.reversedDepth),H=this.localClippingEnabled,xe=ce.init(this.clippingPlanes,H),p=Z.get(v,S.length),p.init(),S.push(p),oe.enabled===!0&&oe.isPresenting===!0){let se=_.xr.getDepthSensingMesh();se!==null&&wc(se,N,-1/0,_.sortObjects)}wc(v,N,0,_.sortObjects),p.finish(),_.sortObjects===!0&&p.sort($,Q),We=oe.enabled===!1||oe.isPresenting===!1||oe.hasDepthSensing()===!1,We&&Re.addToRenderList(p,v),this.info.render.frame++,xe===!0&&ce.beginShadows();let z=m.state.shadowsArray;Ae.render(z,v,N),xe===!0&&ce.endShadows(),this.info.autoReset===!0&&this.info.reset();let G=p.opaque,F=p.transmissive;if(m.setupLights(),N.isArrayCamera){let se=N.cameras;if(F.length>0)for(let pe=0,Se=se.length;pe<Se;pe++){let be=se[pe];Mh(G,F,v,be)}We&&Re.render(v);for(let pe=0,Se=se.length;pe<Se;pe++){let be=se[pe];vh(p,v,be,be.viewport)}}else F.length>0&&Mh(G,F,v,N),We&&Re.render(v),vh(p,v,N);I!==null&&R===0&&(Ze.updateMultisampleRenderTarget(I),Ze.updateRenderTargetMipmap(I)),v.isScene===!0&&v.onAfterRender(_,v,N),de.resetDefaultState(),M=-1,y=null,w.pop(),w.length>0?(m=w[w.length-1],xe===!0&&ce.setGlobalState(_.clippingPlanes,m.state.camera)):m=null,S.pop(),S.length>0?p=S[S.length-1]:p=null};function wc(v,N,z,G){if(v.visible===!1)return;if(v.layers.test(N.layers)){if(v.isGroup)z=v.renderOrder;else if(v.isLOD)v.autoUpdate===!0&&v.update(N);else if(v.isLight)m.pushLight(v),v.castShadow&&m.pushShadow(v);else if(v.isSprite){if(!v.frustumCulled||we.intersectsSprite(v)){G&&Le.setFromMatrixPosition(v.matrixWorld).applyMatrix4(j);let pe=B.update(v),Se=v.material;Se.visible&&p.push(v,pe,Se,z,Le.z,null)}}else if((v.isMesh||v.isLine||v.isPoints)&&(!v.frustumCulled||we.intersectsObject(v))){let pe=B.update(v),Se=v.material;if(G&&(v.boundingSphere!==void 0?(v.boundingSphere===null&&v.computeBoundingSphere(),Le.copy(v.boundingSphere.center)):(pe.boundingSphere===null&&pe.computeBoundingSphere(),Le.copy(pe.boundingSphere.center)),Le.applyMatrix4(v.matrixWorld).applyMatrix4(j)),Array.isArray(Se)){let be=pe.groups;for(let Be=0,He=be.length;Be<He;Be++){let Ue=be[Be],ke=Se[Ue.materialIndex];ke&&ke.visible&&p.push(v,pe,ke,z,Le.z,Ue)}}else Se.visible&&p.push(v,pe,Se,z,Le.z,null)}}let se=v.children;for(let pe=0,Se=se.length;pe<Se;pe++)wc(se[pe],N,z,G)}function vh(v,N,z,G){let F=v.opaque,se=v.transmissive,pe=v.transparent;m.setupLightsView(z),xe===!0&&ce.setGlobalState(_.clippingPlanes,z),G&&Me.viewport(P.copy(G)),F.length>0&&xo(F,N,z),se.length>0&&xo(se,N,z),pe.length>0&&xo(pe,N,z),Me.buffers.depth.setTest(!0),Me.buffers.depth.setMask(!0),Me.buffers.color.setMask(!0),Me.setPolygonOffset(!1)}function Mh(v,N,z,G){if((z.isScene===!0?z.overrideMaterial:null)!==null)return;m.state.transmissionRenderTarget[G.id]===void 0&&(m.state.transmissionRenderTarget[G.id]=new Zn(1,1,{generateMipmaps:!0,type:Fe.has("EXT_color_buffer_half_float")||Fe.has("EXT_color_buffer_float")?sr:Hn,minFilter:$n,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:st.workingColorSpace}));let se=m.state.transmissionRenderTarget[G.id],pe=G.viewport||P;se.setSize(pe.z*_.transmissionResolutionScale,pe.w*_.transmissionResolutionScale);let Se=_.getRenderTarget(),be=_.getActiveCubeFace(),Be=_.getActiveMipmapLevel();_.setRenderTarget(se),_.getClearColor(q),Y=_.getClearAlpha(),Y<1&&_.setClearColor(16777215,.5),_.clear(),We&&Re.render(z);let He=_.toneMapping;_.toneMapping=mi;let Ue=G.viewport;if(G.viewport!==void 0&&(G.viewport=void 0),m.setupLightsView(G),xe===!0&&ce.setGlobalState(_.clippingPlanes,G),xo(v,z,G),Ze.updateMultisampleRenderTarget(se),Ze.updateRenderTargetMipmap(se),Fe.has("WEBGL_multisampled_render_to_texture")===!1){let ke=!1;for(let ut=0,It=N.length;ut<It;ut++){let vt=N[ut],mt=vt.object,Oe=vt.geometry,Et=vt.material,rt=vt.group;if(Et.side===Ln&&mt.layers.test(G.layers)){let _n=Et.side;Et.side=on,Et.needsUpdate=!0,Sh(mt,z,G,Oe,Et,rt),Et.side=_n,Et.needsUpdate=!0,ke=!0}}ke===!0&&(Ze.updateMultisampleRenderTarget(se),Ze.updateRenderTargetMipmap(se))}_.setRenderTarget(Se,be,Be),_.setClearColor(q,Y),Ue!==void 0&&(G.viewport=Ue),_.toneMapping=He}function xo(v,N,z){let G=N.isScene===!0?N.overrideMaterial:null;for(let F=0,se=v.length;F<se;F++){let pe=v[F],Se=pe.object,be=pe.geometry,Be=pe.group,He=pe.material;He.allowOverride===!0&&G!==null&&(He=G),Se.layers.test(z.layers)&&Sh(Se,N,z,be,He,Be)}}function Sh(v,N,z,G,F,se){v.onBeforeRender(_,N,z,G,F,se),v.modelViewMatrix.multiplyMatrices(z.matrixWorldInverse,v.matrixWorld),v.normalMatrix.getNormalMatrix(v.modelViewMatrix),F.onBeforeRender(_,N,z,G,v,se),F.transparent===!0&&F.side===Ln&&F.forceSinglePass===!1?(F.side=on,F.needsUpdate=!0,_.renderBufferDirect(z,N,G,F,v,se),F.side=ui,F.needsUpdate=!0,_.renderBufferDirect(z,N,G,F,v,se),F.side=Ln):_.renderBufferDirect(z,N,G,F,v,se),v.onAfterRender(_,N,z,G,F,se)}function _o(v,N,z){N.isScene!==!0&&(N=_e);let G=Te.get(v),F=m.state.lights,se=m.state.shadowsArray,pe=F.state.version,Se=J.getParameters(v,F.state,se,N,z),be=J.getProgramCacheKey(Se),Be=G.programs;G.environment=v.isMeshStandardMaterial?N.environment:null,G.fog=N.fog,G.envMap=(v.isMeshStandardMaterial?Dt:zt).get(v.envMap||G.environment),G.envMapRotation=G.environment!==null&&v.envMap===null?N.environmentRotation:v.envMapRotation,Be===void 0&&(v.addEventListener("dispose",k),Be=new Map,G.programs=Be);let He=Be.get(be);if(He!==void 0){if(G.currentProgram===He&&G.lightsStateVersion===pe)return Eh(v,Se),He}else Se.uniforms=J.getUniforms(v),v.onBeforeCompile(Se,_),He=J.acquireProgram(Se,be),Be.set(be,He),G.uniforms=Se.uniforms;let Ue=G.uniforms;return(!v.isShaderMaterial&&!v.isRawShaderMaterial||v.clipping===!0)&&(Ue.clippingPlanes=ce.uniform),Eh(v,Se),G.needsLights=qf(v),G.lightsStateVersion=pe,G.needsLights&&(Ue.ambientLightColor.value=F.state.ambient,Ue.lightProbe.value=F.state.probe,Ue.directionalLights.value=F.state.directional,Ue.directionalLightShadows.value=F.state.directionalShadow,Ue.spotLights.value=F.state.spot,Ue.spotLightShadows.value=F.state.spotShadow,Ue.rectAreaLights.value=F.state.rectArea,Ue.ltc_1.value=F.state.rectAreaLTC1,Ue.ltc_2.value=F.state.rectAreaLTC2,Ue.pointLights.value=F.state.point,Ue.pointLightShadows.value=F.state.pointShadow,Ue.hemisphereLights.value=F.state.hemi,Ue.directionalShadowMap.value=F.state.directionalShadowMap,Ue.directionalShadowMatrix.value=F.state.directionalShadowMatrix,Ue.spotShadowMap.value=F.state.spotShadowMap,Ue.spotLightMatrix.value=F.state.spotLightMatrix,Ue.spotLightMap.value=F.state.spotLightMap,Ue.pointShadowMap.value=F.state.pointShadowMap,Ue.pointShadowMatrix.value=F.state.pointShadowMatrix),G.currentProgram=He,G.uniformsList=null,He}function wh(v){if(v.uniformsList===null){let N=v.currentProgram.getUniforms();v.uniformsList=hr.seqWithValue(N.seq,v.uniforms)}return v.uniformsList}function Eh(v,N){let z=Te.get(v);z.outputColorSpace=N.outputColorSpace,z.batching=N.batching,z.batchingColor=N.batchingColor,z.instancing=N.instancing,z.instancingColor=N.instancingColor,z.instancingMorph=N.instancingMorph,z.skinning=N.skinning,z.morphTargets=N.morphTargets,z.morphNormals=N.morphNormals,z.morphColors=N.morphColors,z.morphTargetsCount=N.morphTargetsCount,z.numClippingPlanes=N.numClippingPlanes,z.numIntersection=N.numClipIntersection,z.vertexAlphas=N.vertexAlphas,z.vertexTangents=N.vertexTangents,z.toneMapping=N.toneMapping}function Wf(v,N,z,G,F){N.isScene!==!0&&(N=_e),Ze.resetTextureUnits();let se=N.fog,pe=G.isMeshStandardMaterial?N.environment:null,Se=I===null?_.outputColorSpace:I.isXRRenderTarget===!0?I.texture.colorSpace:ns,be=(G.isMeshStandardMaterial?Dt:zt).get(G.envMap||pe),Be=G.vertexColors===!0&&!!z.attributes.color&&z.attributes.color.itemSize===4,He=!!z.attributes.tangent&&(!!G.normalMap||G.anisotropy>0),Ue=!!z.morphAttributes.position,ke=!!z.morphAttributes.normal,ut=!!z.morphAttributes.color,It=mi;G.toneMapped&&(I===null||I.isXRRenderTarget===!0)&&(It=_.toneMapping);let vt=z.morphAttributes.position||z.morphAttributes.normal||z.morphAttributes.color,mt=vt!==void 0?vt.length:0,Oe=Te.get(G),Et=m.state.lights;if(xe===!0&&(H===!0||v!==y)){let tn=v===y&&G.id===M;ce.setState(G,v,tn)}let rt=!1;G.version===Oe.__version?(Oe.needsLights&&Oe.lightsStateVersion!==Et.state.version||Oe.outputColorSpace!==Se||F.isBatchedMesh&&Oe.batching===!1||!F.isBatchedMesh&&Oe.batching===!0||F.isBatchedMesh&&Oe.batchingColor===!0&&F.colorTexture===null||F.isBatchedMesh&&Oe.batchingColor===!1&&F.colorTexture!==null||F.isInstancedMesh&&Oe.instancing===!1||!F.isInstancedMesh&&Oe.instancing===!0||F.isSkinnedMesh&&Oe.skinning===!1||!F.isSkinnedMesh&&Oe.skinning===!0||F.isInstancedMesh&&Oe.instancingColor===!0&&F.instanceColor===null||F.isInstancedMesh&&Oe.instancingColor===!1&&F.instanceColor!==null||F.isInstancedMesh&&Oe.instancingMorph===!0&&F.morphTexture===null||F.isInstancedMesh&&Oe.instancingMorph===!1&&F.morphTexture!==null||Oe.envMap!==be||G.fog===!0&&Oe.fog!==se||Oe.numClippingPlanes!==void 0&&(Oe.numClippingPlanes!==ce.numPlanes||Oe.numIntersection!==ce.numIntersection)||Oe.vertexAlphas!==Be||Oe.vertexTangents!==He||Oe.morphTargets!==Ue||Oe.morphNormals!==ke||Oe.morphColors!==ut||Oe.toneMapping!==It||Oe.morphTargetsCount!==mt)&&(rt=!0):(rt=!0,Oe.__version=G.version);let _n=Oe.currentProgram;rt===!0&&(_n=_o(G,N,F));let Rs=!1,bn=!1,br=!1,Tt=_n.getUniforms(),Rn=Oe.uniforms;if(Me.useProgram(_n.program)&&(Rs=!0,bn=!0,br=!0),G.id!==M&&(M=G.id,bn=!0),Rs||y!==v){Me.buffers.depth.getReversed()&&v.reversedDepth!==!0&&(v._reversedDepth=!0,v.updateProjectionMatrix()),Tt.setValue(C,"projectionMatrix",v.projectionMatrix),Tt.setValue(C,"viewMatrix",v.matrixWorldInverse);let hn=Tt.map.cameraPosition;hn!==void 0&&hn.setValue(C,he.setFromMatrixPosition(v.matrixWorld)),Pe.logarithmicDepthBuffer&&Tt.setValue(C,"logDepthBufFC",2/(Math.log(v.far+1)/Math.LN2)),(G.isMeshPhongMaterial||G.isMeshToonMaterial||G.isMeshLambertMaterial||G.isMeshBasicMaterial||G.isMeshStandardMaterial||G.isShaderMaterial)&&Tt.setValue(C,"isOrthographic",v.isOrthographicCamera===!0),y!==v&&(y=v,bn=!0,br=!0)}if(F.isSkinnedMesh){Tt.setOptional(C,F,"bindMatrix"),Tt.setOptional(C,F,"bindMatrixInverse");let tn=F.skeleton;tn&&(tn.boneTexture===null&&tn.computeBoneTexture(),Tt.setValue(C,"boneTexture",tn.boneTexture,Ze))}F.isBatchedMesh&&(Tt.setOptional(C,F,"batchingTexture"),Tt.setValue(C,"batchingTexture",F._matricesTexture,Ze),Tt.setOptional(C,F,"batchingIdTexture"),Tt.setValue(C,"batchingIdTexture",F._indirectTexture,Ze),Tt.setOptional(C,F,"batchingColorTexture"),F._colorsTexture!==null&&Tt.setValue(C,"batchingColorTexture",F._colorsTexture,Ze));let Cn=z.morphAttributes;if((Cn.position!==void 0||Cn.normal!==void 0||Cn.color!==void 0)&&re.update(F,z,_n),(bn||Oe.receiveShadow!==F.receiveShadow)&&(Oe.receiveShadow=F.receiveShadow,Tt.setValue(C,"receiveShadow",F.receiveShadow)),G.isMeshGouraudMaterial&&G.envMap!==null&&(Rn.envMap.value=be,Rn.flipEnvMap.value=be.isCubeTexture&&be.isRenderTargetTexture===!1?-1:1),G.isMeshStandardMaterial&&G.envMap===null&&N.environment!==null&&(Rn.envMapIntensity.value=N.environmentIntensity),bn&&(Tt.setValue(C,"toneMappingExposure",_.toneMappingExposure),Oe.needsLights&&Xf(Rn,br),se&&G.fog===!0&&ee.refreshFogUniforms(Rn,se),ee.refreshMaterialUniforms(Rn,G,L,te,m.state.transmissionRenderTarget[v.id]),hr.upload(C,wh(Oe),Rn,Ze)),G.isShaderMaterial&&G.uniformsNeedUpdate===!0&&(hr.upload(C,wh(Oe),Rn,Ze),G.uniformsNeedUpdate=!1),G.isSpriteMaterial&&Tt.setValue(C,"center",F.center),Tt.setValue(C,"modelViewMatrix",F.modelViewMatrix),Tt.setValue(C,"normalMatrix",F.normalMatrix),Tt.setValue(C,"modelMatrix",F.matrixWorld),G.isShaderMaterial||G.isRawShaderMaterial){let tn=G.uniformsGroups;for(let hn=0,Ec=tn.length;hn<Ec;hn++){let Zi=tn[hn];Ye.update(Zi,_n),Ye.bind(Zi,_n)}}return _n}function Xf(v,N){v.ambientLightColor.needsUpdate=N,v.lightProbe.needsUpdate=N,v.directionalLights.needsUpdate=N,v.directionalLightShadows.needsUpdate=N,v.pointLights.needsUpdate=N,v.pointLightShadows.needsUpdate=N,v.spotLights.needsUpdate=N,v.spotLightShadows.needsUpdate=N,v.rectAreaLights.needsUpdate=N,v.hemisphereLights.needsUpdate=N}function qf(v){return v.isMeshLambertMaterial||v.isMeshToonMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isShadowMaterial||v.isShaderMaterial&&v.lights===!0}this.getActiveCubeFace=function(){return T},this.getActiveMipmapLevel=function(){return R},this.getRenderTarget=function(){return I},this.setRenderTargetTextures=function(v,N,z){let G=Te.get(v);G.__autoAllocateDepthBuffer=v.resolveDepthBuffer===!1,G.__autoAllocateDepthBuffer===!1&&(G.__useRenderToTexture=!1),Te.get(v.texture).__webglTexture=N,Te.get(v.depthTexture).__webglTexture=G.__autoAllocateDepthBuffer?void 0:z,G.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(v,N){let z=Te.get(v);z.__webglFramebuffer=N,z.__useDefaultFramebuffer=N===void 0};let Yf=C.createFramebuffer();this.setRenderTarget=function(v,N=0,z=0){I=v,T=N,R=z;let G=!0,F=null,se=!1,pe=!1;if(v){let be=Te.get(v);if(be.__useDefaultFramebuffer!==void 0)Me.bindFramebuffer(C.FRAMEBUFFER,null),G=!1;else if(be.__webglFramebuffer===void 0)Ze.setupRenderTarget(v);else if(be.__hasExternalTextures)Ze.rebindTextures(v,Te.get(v.texture).__webglTexture,Te.get(v.depthTexture).__webglTexture);else if(v.depthBuffer){let Ue=v.depthTexture;if(be.__boundDepthTexture!==Ue){if(Ue!==null&&Te.has(Ue)&&(v.width!==Ue.image.width||v.height!==Ue.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");Ze.setupDepthRenderbuffer(v)}}let Be=v.texture;(Be.isData3DTexture||Be.isDataArrayTexture||Be.isCompressedArrayTexture)&&(pe=!0);let He=Te.get(v).__webglFramebuffer;v.isWebGLCubeRenderTarget?(Array.isArray(He[N])?F=He[N][z]:F=He[N],se=!0):v.samples>0&&Ze.useMultisampledRTT(v)===!1?F=Te.get(v).__webglMultisampledFramebuffer:Array.isArray(He)?F=He[z]:F=He,P.copy(v.viewport),O.copy(v.scissor),V=v.scissorTest}else P.copy(W).multiplyScalar(L).floor(),O.copy(ae).multiplyScalar(L).floor(),V=ge;if(z!==0&&(F=Yf),Me.bindFramebuffer(C.FRAMEBUFFER,F)&&G&&Me.drawBuffers(v,F),Me.viewport(P),Me.scissor(O),Me.setScissorTest(V),se){let be=Te.get(v.texture);C.framebufferTexture2D(C.FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_CUBE_MAP_POSITIVE_X+N,be.__webglTexture,z)}else if(pe){let be=N;for(let Be=0;Be<v.textures.length;Be++){let He=Te.get(v.textures[Be]);C.framebufferTextureLayer(C.FRAMEBUFFER,C.COLOR_ATTACHMENT0+Be,He.__webglTexture,z,be)}}else if(v!==null&&z!==0){let be=Te.get(v.texture);C.framebufferTexture2D(C.FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_2D,be.__webglTexture,z)}M=-1},this.readRenderTargetPixels=function(v,N,z,G,F,se,pe,Se=0){if(!(v&&v.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let be=Te.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&pe!==void 0&&(be=be[pe]),be){Me.bindFramebuffer(C.FRAMEBUFFER,be);try{let Be=v.textures[Se],He=Be.format,Ue=Be.type;if(!Pe.textureFormatReadable(He)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Pe.textureTypeReadable(Ue)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}N>=0&&N<=v.width-G&&z>=0&&z<=v.height-F&&(v.textures.length>1&&C.readBuffer(C.COLOR_ATTACHMENT0+Se),C.readPixels(N,z,G,F,Ce.convert(He),Ce.convert(Ue),se))}finally{let Be=I!==null?Te.get(I).__webglFramebuffer:null;Me.bindFramebuffer(C.FRAMEBUFFER,Be)}}},this.readRenderTargetPixelsAsync=async function(v,N,z,G,F,se,pe,Se=0){if(!(v&&v.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let be=Te.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&pe!==void 0&&(be=be[pe]),be)if(N>=0&&N<=v.width-G&&z>=0&&z<=v.height-F){Me.bindFramebuffer(C.FRAMEBUFFER,be);let Be=v.textures[Se],He=Be.format,Ue=Be.type;if(!Pe.textureFormatReadable(He))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Pe.textureTypeReadable(Ue))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ke=C.createBuffer();C.bindBuffer(C.PIXEL_PACK_BUFFER,ke),C.bufferData(C.PIXEL_PACK_BUFFER,se.byteLength,C.STREAM_READ),v.textures.length>1&&C.readBuffer(C.COLOR_ATTACHMENT0+Se),C.readPixels(N,z,G,F,Ce.convert(He),Ce.convert(Ue),0);let ut=I!==null?Te.get(I).__webglFramebuffer:null;Me.bindFramebuffer(C.FRAMEBUFFER,ut);let It=C.fenceSync(C.SYNC_GPU_COMMANDS_COMPLETE,0);return C.flush(),await Uu(C,It,4),C.bindBuffer(C.PIXEL_PACK_BUFFER,ke),C.getBufferSubData(C.PIXEL_PACK_BUFFER,0,se),C.deleteBuffer(ke),C.deleteSync(It),se}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(v,N=null,z=0){let G=Math.pow(2,-z),F=Math.floor(v.image.width*G),se=Math.floor(v.image.height*G),pe=N!==null?N.x:0,Se=N!==null?N.y:0;Ze.setTexture2D(v,0),C.copyTexSubImage2D(C.TEXTURE_2D,z,0,0,pe,Se,F,se),Me.unbindTexture()};let Zf=C.createFramebuffer(),Kf=C.createFramebuffer();this.copyTextureToTexture=function(v,N,z=null,G=null,F=0,se=null){se===null&&(F!==0?(Js("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),se=F,F=0):se=0);let pe,Se,be,Be,He,Ue,ke,ut,It,vt=v.isCompressedTexture?v.mipmaps[se]:v.image;if(z!==null)pe=z.max.x-z.min.x,Se=z.max.y-z.min.y,be=z.isBox3?z.max.z-z.min.z:1,Be=z.min.x,He=z.min.y,Ue=z.isBox3?z.min.z:0;else{let Cn=Math.pow(2,-F);pe=Math.floor(vt.width*Cn),Se=Math.floor(vt.height*Cn),v.isDataArrayTexture?be=vt.depth:v.isData3DTexture?be=Math.floor(vt.depth*Cn):be=1,Be=0,He=0,Ue=0}G!==null?(ke=G.x,ut=G.y,It=G.z):(ke=0,ut=0,It=0);let mt=Ce.convert(N.format),Oe=Ce.convert(N.type),Et;N.isData3DTexture?(Ze.setTexture3D(N,0),Et=C.TEXTURE_3D):N.isDataArrayTexture||N.isCompressedArrayTexture?(Ze.setTexture2DArray(N,0),Et=C.TEXTURE_2D_ARRAY):(Ze.setTexture2D(N,0),Et=C.TEXTURE_2D),C.pixelStorei(C.UNPACK_FLIP_Y_WEBGL,N.flipY),C.pixelStorei(C.UNPACK_PREMULTIPLY_ALPHA_WEBGL,N.premultiplyAlpha),C.pixelStorei(C.UNPACK_ALIGNMENT,N.unpackAlignment);let rt=C.getParameter(C.UNPACK_ROW_LENGTH),_n=C.getParameter(C.UNPACK_IMAGE_HEIGHT),Rs=C.getParameter(C.UNPACK_SKIP_PIXELS),bn=C.getParameter(C.UNPACK_SKIP_ROWS),br=C.getParameter(C.UNPACK_SKIP_IMAGES);C.pixelStorei(C.UNPACK_ROW_LENGTH,vt.width),C.pixelStorei(C.UNPACK_IMAGE_HEIGHT,vt.height),C.pixelStorei(C.UNPACK_SKIP_PIXELS,Be),C.pixelStorei(C.UNPACK_SKIP_ROWS,He),C.pixelStorei(C.UNPACK_SKIP_IMAGES,Ue);let Tt=v.isDataArrayTexture||v.isData3DTexture,Rn=N.isDataArrayTexture||N.isData3DTexture;if(v.isDepthTexture){let Cn=Te.get(v),tn=Te.get(N),hn=Te.get(Cn.__renderTarget),Ec=Te.get(tn.__renderTarget);Me.bindFramebuffer(C.READ_FRAMEBUFFER,hn.__webglFramebuffer),Me.bindFramebuffer(C.DRAW_FRAMEBUFFER,Ec.__webglFramebuffer);for(let Zi=0;Zi<be;Zi++)Tt&&(C.framebufferTextureLayer(C.READ_FRAMEBUFFER,C.COLOR_ATTACHMENT0,Te.get(v).__webglTexture,F,Ue+Zi),C.framebufferTextureLayer(C.DRAW_FRAMEBUFFER,C.COLOR_ATTACHMENT0,Te.get(N).__webglTexture,se,It+Zi)),C.blitFramebuffer(Be,He,pe,Se,ke,ut,pe,Se,C.DEPTH_BUFFER_BIT,C.NEAREST);Me.bindFramebuffer(C.READ_FRAMEBUFFER,null),Me.bindFramebuffer(C.DRAW_FRAMEBUFFER,null)}else if(F!==0||v.isRenderTargetTexture||Te.has(v)){let Cn=Te.get(v),tn=Te.get(N);Me.bindFramebuffer(C.READ_FRAMEBUFFER,Zf),Me.bindFramebuffer(C.DRAW_FRAMEBUFFER,Kf);for(let hn=0;hn<be;hn++)Tt?C.framebufferTextureLayer(C.READ_FRAMEBUFFER,C.COLOR_ATTACHMENT0,Cn.__webglTexture,F,Ue+hn):C.framebufferTexture2D(C.READ_FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_2D,Cn.__webglTexture,F),Rn?C.framebufferTextureLayer(C.DRAW_FRAMEBUFFER,C.COLOR_ATTACHMENT0,tn.__webglTexture,se,It+hn):C.framebufferTexture2D(C.DRAW_FRAMEBUFFER,C.COLOR_ATTACHMENT0,C.TEXTURE_2D,tn.__webglTexture,se),F!==0?C.blitFramebuffer(Be,He,pe,Se,ke,ut,pe,Se,C.COLOR_BUFFER_BIT,C.NEAREST):Rn?C.copyTexSubImage3D(Et,se,ke,ut,It+hn,Be,He,pe,Se):C.copyTexSubImage2D(Et,se,ke,ut,Be,He,pe,Se);Me.bindFramebuffer(C.READ_FRAMEBUFFER,null),Me.bindFramebuffer(C.DRAW_FRAMEBUFFER,null)}else Rn?v.isDataTexture||v.isData3DTexture?C.texSubImage3D(Et,se,ke,ut,It,pe,Se,be,mt,Oe,vt.data):N.isCompressedArrayTexture?C.compressedTexSubImage3D(Et,se,ke,ut,It,pe,Se,be,mt,vt.data):C.texSubImage3D(Et,se,ke,ut,It,pe,Se,be,mt,Oe,vt):v.isDataTexture?C.texSubImage2D(C.TEXTURE_2D,se,ke,ut,pe,Se,mt,Oe,vt.data):v.isCompressedTexture?C.compressedTexSubImage2D(C.TEXTURE_2D,se,ke,ut,vt.width,vt.height,mt,vt.data):C.texSubImage2D(C.TEXTURE_2D,se,ke,ut,pe,Se,mt,Oe,vt);C.pixelStorei(C.UNPACK_ROW_LENGTH,rt),C.pixelStorei(C.UNPACK_IMAGE_HEIGHT,_n),C.pixelStorei(C.UNPACK_SKIP_PIXELS,Rs),C.pixelStorei(C.UNPACK_SKIP_ROWS,bn),C.pixelStorei(C.UNPACK_SKIP_IMAGES,br),se===0&&N.generateMipmaps&&C.generateMipmap(Et),Me.unbindTexture()},this.initRenderTarget=function(v){Te.get(v).__webglFramebuffer===void 0&&Ze.setupRenderTarget(v)},this.initTexture=function(v){v.isCubeTexture?Ze.setTextureCube(v,0):v.isData3DTexture?Ze.setTexture3D(v,0):v.isDataArrayTexture||v.isCompressedArrayTexture?Ze.setTexture2DArray(v,0):Ze.setTexture2D(v,0),Me.unbindTexture()},this.resetState=function(){T=0,R=0,I=null,Me.reset(),de.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Bn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let n=this.getContext();n.drawingBufferColorSpace=st._getDrawingBufferColorSpace(e),n.unpackColorSpace=st._getUnpackColorSpace()}};var df={POSITION:["byte","byte normalized","unsigned byte","unsigned byte normalized","short","short normalized","unsigned short","unsigned short normalized"],NORMAL:["byte normalized","short normalized"],TANGENT:["byte normalized","short normalized"],TEXCOORD:["byte","byte normalized","unsigned byte","short","short normalized","unsigned short"]},gs=class{constructor(){this.textureUtils=null,this.pluginCallbacks=[],this.register(function(e){return new Xl(e)}),this.register(function(e){return new ql(e)}),this.register(function(e){return new Jl(e)}),this.register(function(e){return new jl(e)}),this.register(function(e){return new $l(e)}),this.register(function(e){return new Ql(e)}),this.register(function(e){return new Yl(e)}),this.register(function(e){return new Zl(e)}),this.register(function(e){return new Kl(e)}),this.register(function(e){return new kl(e)}),this.register(function(e){return new eh(e)}),this.register(function(e){return new th(e)}),this.register(function(e){return new nh(e)}),this.register(function(e){return new ih(e)})}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}setTextureUtils(e){return this.textureUtils=e,this}parse(e,n,i,s){let r=new Wl,o=[];for(let a=0,c=this.pluginCallbacks.length;a<c;a++)o.push(this.pluginCallbacks[a](r));r.setPlugins(o),r.setTextureUtils(this.textureUtils),r.writeAsync(e,n,s).catch(i)}parseAsync(e,n){let i=this;return new Promise(function(s,r){i.parse(e,s,r,n)})}},Qe={POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,BYTE:5120,UNSIGNED_BYTE:5121,SHORT:5122,UNSIGNED_SHORT:5123,INT:5124,UNSIGNED_INT:5125,FLOAT:5126,ARRAY_BUFFER:34962,ELEMENT_ARRAY_BUFFER:34963,NEAREST:9728,LINEAR:9729,NEAREST_MIPMAP_NEAREST:9984,LINEAR_MIPMAP_NEAREST:9985,NEAREST_MIPMAP_LINEAR:9986,LINEAR_MIPMAP_LINEAR:9987,CLAMP_TO_EDGE:33071,MIRRORED_REPEAT:33648,REPEAT:10497},Hl="KHR_mesh_quantization",Tn={};Tn[Jt]=Qe.NEAREST;Tn[ma]=Qe.NEAREST_MIPMAP_NEAREST;Tn[hs]=Qe.NEAREST_MIPMAP_LINEAR;Tn[Mn]=Qe.LINEAR;Tn[nr]=Qe.LINEAR_MIPMAP_NEAREST;Tn[$n]=Qe.LINEAR_MIPMAP_LINEAR;Tn[qn]=Qe.CLAMP_TO_EDGE;Tn[Xs]=Qe.REPEAT;Tn[qs]=Qe.MIRRORED_REPEAT;var pf={scale:"scale",position:"translation",quaternion:"rotation",morphTargetInfluences:"weights"},xg=new Ke,mf=12,_g=1179937895,bg=2,gf=8,yg=1313821514,vg=5130562;function to(t,e){return t.length===e.length&&t.every(function(n,i){return n===e[i]})}function Mg(t){return new TextEncoder().encode(t).buffer}function Sg(t){return to(t.elements,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])}function wg(t,e,n){let i={min:new Array(t.itemSize).fill(Number.POSITIVE_INFINITY),max:new Array(t.itemSize).fill(Number.NEGATIVE_INFINITY)};for(let s=e;s<e+n;s++)for(let r=0;r<t.itemSize;r++){let o;t.itemSize>4?o=t.array[s*t.itemSize+r]:(r===0?o=t.getX(s):r===1?o=t.getY(s):r===2?o=t.getZ(s):r===3&&(o=t.getW(s)),t.normalized===!0&&(o=gi.normalize(o,t.array))),i.min[r]=Math.min(i.min[r],o),i.max[r]=Math.max(i.max[r],o)}return i}function _f(t){return Math.ceil(t/4)*4}function Gl(t,e=0){let n=_f(t.byteLength);if(n!==t.byteLength){let i=new Uint8Array(n);if(i.set(new Uint8Array(t)),e!==0)for(let s=t.byteLength;s<n;s++)i[s]=e;return i.buffer}return t}function xf(){return typeof document>"u"&&typeof OffscreenCanvas<"u"?new OffscreenCanvas(1,1):document.createElement("canvas")}function Eg(t,e){if(typeof OffscreenCanvas<"u"&&t instanceof OffscreenCanvas){let n;return e==="image/jpeg"?n=.92:e==="image/webp"&&(n=.8),t.convertToBlob({type:e,quality:n})}else return new Promise(n=>t.toBlob(n,e))}var Wl=class{constructor(){this.plugins=[],this.options={},this.pending=[],this.buffers=[],this.byteOffset=0,this.buffers=[],this.nodeMap=new Map,this.skins=[],this.extensionsUsed={},this.extensionsRequired={},this.uids=new Map,this.uid=0,this.json={asset:{version:"2.0",generator:"THREE.GLTFExporter r180"}},this.cache={meshes:new Map,attributes:new Map,attributesNormalized:new Map,materials:new Map,textures:new Map,images:new Map},this.textureUtils=null}setPlugins(e){this.plugins=e}setTextureUtils(e){this.textureUtils=e}async writeAsync(e,n,i={}){this.options=Object.assign({binary:!1,trs:!1,onlyVisible:!0,maxTextureSize:1/0,animations:[],includeCustomExtensions:!1},i),this.options.animations.length>0&&(this.options.trs=!0),await this.processInputAsync(e),await Promise.all(this.pending);let s=this,r=s.buffers,o=s.json;i=s.options;let a=s.extensionsUsed,c=s.extensionsRequired,l=new Blob(r,{type:"application/octet-stream"}),u=Object.keys(a),h=Object.keys(c);if(u.length>0&&(o.extensionsUsed=u),h.length>0&&(o.extensionsRequired=h),o.buffers&&o.buffers.length>0&&(o.buffers[0].byteLength=l.size),i.binary===!0){let f=new FileReader;f.readAsArrayBuffer(l),f.onloadend=function(){let d=Gl(f.result),g=new DataView(new ArrayBuffer(gf));g.setUint32(0,d.byteLength,!0),g.setUint32(4,vg,!0);let x=Gl(Mg(JSON.stringify(o)),32),p=new DataView(new ArrayBuffer(gf));p.setUint32(0,x.byteLength,!0),p.setUint32(4,yg,!0);let m=new ArrayBuffer(mf),S=new DataView(m);S.setUint32(0,_g,!0),S.setUint32(4,bg,!0);let w=mf+p.byteLength+x.byteLength+g.byteLength+d.byteLength;S.setUint32(8,w,!0);let _=new Blob([m,p,x,g,d],{type:"application/octet-stream"}),E=new FileReader;E.readAsArrayBuffer(_),E.onloadend=function(){n(E.result)}}}else if(o.buffers&&o.buffers.length>0){let f=new FileReader;f.readAsDataURL(l),f.onloadend=function(){let d=f.result;o.buffers[0].uri=d,n(o)}}else n(o)}serializeUserData(e,n){if(Object.keys(e.userData).length===0)return;let i=this.options,s=this.extensionsUsed;try{let r=JSON.parse(JSON.stringify(e.userData));if(i.includeCustomExtensions&&r.gltfExtensions){n.extensions===void 0&&(n.extensions={});for(let o in r.gltfExtensions)n.extensions[o]=r.gltfExtensions[o],s[o]=!0;delete r.gltfExtensions}Object.keys(r).length>0&&(n.extras=r)}catch(r){console.warn("THREE.GLTFExporter: userData of '"+e.name+"' won't be serialized because of JSON.stringify error - "+r.message)}}getUID(e,n=!1){if(this.uids.has(e)===!1){let s=new Map;s.set(!0,this.uid++),s.set(!1,this.uid++),this.uids.set(e,s)}return this.uids.get(e).get(n)}isNormalizedNormalAttribute(e){if(this.cache.attributesNormalized.has(e))return!1;let i=new U;for(let s=0,r=e.count;s<r;s++)if(Math.abs(i.fromBufferAttribute(e,s).length()-1)>5e-4)return!1;return!0}createNormalizedNormalAttribute(e){let n=this.cache;if(n.attributesNormalized.has(e))return n.attributesNormalized.get(e);let i=e.clone(),s=new U;for(let r=0,o=i.count;r<o;r++)s.fromBufferAttribute(i,r),s.x===0&&s.y===0&&s.z===0?s.setX(1):s.normalize(),i.setXYZ(r,s.x,s.y,s.z);return n.attributesNormalized.set(e,i),i}applyTextureTransform(e,n){let i=!1,s={};(n.offset.x!==0||n.offset.y!==0)&&(s.offset=n.offset.toArray(),i=!0),n.rotation!==0&&(s.rotation=n.rotation,i=!0),(n.repeat.x!==1||n.repeat.y!==1)&&(s.scale=n.repeat.toArray(),i=!0),i&&(e.extensions=e.extensions||{},e.extensions.KHR_texture_transform=s,this.extensionsUsed.KHR_texture_transform=!0)}async buildMetalRoughTextureAsync(e,n){if(e===n)return e;function i(d){return d.colorSpace===sn?function(x){return x<.04045?x*.0773993808:Math.pow(x*.9478672986+.0521327014,2.4)}:function(x){return x}}e instanceof rs&&(e=await this.decompressTextureAsync(e)),n instanceof rs&&(n=await this.decompressTextureAsync(n));let s=e?e.image:null,r=n?n.image:null,o=Math.max(s?s.width:0,r?r.width:0),a=Math.max(s?s.height:0,r?r.height:0),c=xf();c.width=o,c.height=a;let l=c.getContext("2d",{willReadFrequently:!0});l.fillStyle="#00ffff",l.fillRect(0,0,o,a);let u=l.getImageData(0,0,o,a);if(s){l.drawImage(s,0,0,o,a);let d=i(e),g=l.getImageData(0,0,o,a).data;for(let x=2;x<g.length;x+=4)u.data[x]=d(g[x]/256)*256}if(r){l.drawImage(r,0,0,o,a);let d=i(n),g=l.getImageData(0,0,o,a).data;for(let x=1;x<g.length;x+=4)u.data[x]=d(g[x]/256)*256}l.putImageData(u,0,0);let f=(e||n).clone();return f.source=new Di(c),f.colorSpace=Wn,f.channel=(e||n).channel,e&&n&&e.channel!==n.channel&&console.warn("THREE.GLTFExporter: UV channels for metalnessMap and roughnessMap textures must match."),console.warn("THREE.GLTFExporter: Merged metalnessMap and roughnessMap textures."),f}async decompressTextureAsync(e,n=1/0){if(this.textureUtils===null)throw new Error("THREE.GLTFExporter: setTextureUtils() must be called to process compressed textures.");return await this.textureUtils.decompress(e,n)}processBuffer(e){let n=this.json,i=this.buffers;return n.buffers||(n.buffers=[{byteLength:0}]),i.push(e),0}processBufferView(e,n,i,s,r){let o=this.json;o.bufferViews||(o.bufferViews=[]);let a;switch(n){case Qe.BYTE:case Qe.UNSIGNED_BYTE:a=1;break;case Qe.SHORT:case Qe.UNSIGNED_SHORT:a=2;break;default:a=4}let c=e.itemSize*a;r===Qe.ARRAY_BUFFER&&(c=Math.ceil(c/4)*4);let l=_f(s*c),u=new DataView(new ArrayBuffer(l)),h=0;for(let g=i;g<i+s;g++){for(let x=0;x<e.itemSize;x++){let p;e.itemSize>4?p=e.array[g*e.itemSize+x]:(x===0?p=e.getX(g):x===1?p=e.getY(g):x===2?p=e.getZ(g):x===3&&(p=e.getW(g)),e.normalized===!0&&(p=gi.normalize(p,e.array))),n===Qe.FLOAT?u.setFloat32(h,p,!0):n===Qe.INT?u.setInt32(h,p,!0):n===Qe.UNSIGNED_INT?u.setUint32(h,p,!0):n===Qe.SHORT?u.setInt16(h,p,!0):n===Qe.UNSIGNED_SHORT?u.setUint16(h,p,!0):n===Qe.BYTE?u.setInt8(h,p):n===Qe.UNSIGNED_BYTE&&u.setUint8(h,p),h+=a}h%c!==0&&(h+=c-h%c)}let f={buffer:this.processBuffer(u.buffer),byteOffset:this.byteOffset,byteLength:l};return r!==void 0&&(f.target=r),r===Qe.ARRAY_BUFFER&&(f.byteStride=c),this.byteOffset+=l,o.bufferViews.push(f),{id:o.bufferViews.length-1,byteLength:0}}processBufferViewImage(e){let n=this,i=n.json;return i.bufferViews||(i.bufferViews=[]),new Promise(function(s){let r=new FileReader;r.readAsArrayBuffer(e),r.onloadend=function(){let o=Gl(r.result),a={buffer:n.processBuffer(o),byteOffset:n.byteOffset,byteLength:o.byteLength};n.byteOffset+=o.byteLength,s(i.bufferViews.push(a)-1)}})}processAccessor(e,n,i,s){let r=this.json,o={1:"SCALAR",2:"VEC2",3:"VEC3",4:"VEC4",9:"MAT3",16:"MAT4"},a;if(e.array.constructor===Float32Array)a=Qe.FLOAT;else if(e.array.constructor===Int32Array)a=Qe.INT;else if(e.array.constructor===Uint32Array)a=Qe.UNSIGNED_INT;else if(e.array.constructor===Int16Array)a=Qe.SHORT;else if(e.array.constructor===Uint16Array)a=Qe.UNSIGNED_SHORT;else if(e.array.constructor===Int8Array)a=Qe.BYTE;else if(e.array.constructor===Uint8Array)a=Qe.UNSIGNED_BYTE;else throw new Error("THREE.GLTFExporter: Unsupported bufferAttribute component type: "+e.array.constructor.name);if(i===void 0&&(i=0),(s===void 0||s===1/0)&&(s=e.count),s===0)return null;let c=wg(e,i,s),l;n!==void 0&&(l=e===n.index?Qe.ELEMENT_ARRAY_BUFFER:Qe.ARRAY_BUFFER);let u=this.processBufferView(e,a,i,s,l),h={bufferView:u.id,byteOffset:u.byteOffset,componentType:a,count:s,max:c.max,min:c.min,type:o[e.itemSize]};return e.normalized===!0&&(h.normalized=!0),r.accessors||(r.accessors=[]),r.accessors.push(h)-1}processImage(e,n,i,s="image/png"){if(e!==null){let r=this,o=r.cache,a=r.json,c=r.options,l=r.pending;o.images.has(e)||o.images.set(e,{});let u=o.images.get(e),h=s+":flipY/"+i.toString();if(u[h]!==void 0)return u[h];a.images||(a.images=[]);let f={mimeType:s},d=xf();d.width=Math.min(e.width,c.maxTextureSize),d.height=Math.min(e.height,c.maxTextureSize);let g=d.getContext("2d",{willReadFrequently:!0});if(i===!0&&(g.translate(0,d.height),g.scale(1,-1)),e.data!==void 0){n!==un&&console.error("GLTFExporter: Only RGBAFormat is supported.",n),(e.width>c.maxTextureSize||e.height>c.maxTextureSize)&&console.warn("GLTFExporter: Image size is bigger than maxTextureSize",e);let p=new Uint8ClampedArray(e.height*e.width*4);for(let m=0;m<p.length;m+=4)p[m+0]=e.data[m+0],p[m+1]=e.data[m+1],p[m+2]=e.data[m+2],p[m+3]=e.data[m+3];g.putImageData(new ImageData(p,e.width,e.height),0,0)}else if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap||typeof OffscreenCanvas<"u"&&e instanceof OffscreenCanvas)g.drawImage(e,0,0,d.width,d.height);else throw new Error("THREE.GLTFExporter: Invalid image type. Use HTMLImageElement, HTMLCanvasElement, ImageBitmap or OffscreenCanvas.");c.binary===!0?l.push(Eg(d,s).then(p=>r.processBufferViewImage(p)).then(p=>{f.bufferView=p})):f.uri=js.getDataURL(d,s);let x=a.images.push(f)-1;return u[h]=x,x}else throw new Error("THREE.GLTFExporter: No valid image data found. Unable to process texture.")}processSampler(e){let n=this.json;n.samplers||(n.samplers=[]);let i={magFilter:Tn[e.magFilter],minFilter:Tn[e.minFilter],wrapS:Tn[e.wrapS],wrapT:Tn[e.wrapT]};return n.samplers.push(i)-1}async processTextureAsync(e){let i=this.options,s=this.cache,r=this.json;if(s.textures.has(e))return s.textures.get(e);r.textures||(r.textures=[]),e instanceof rs&&(e=await this.decompressTextureAsync(e,i.maxTextureSize));let o=e.userData.mimeType;o==="image/webp"&&(o="image/png");let a={sampler:this.processSampler(e),source:this.processImage(e.image,e.format,e.flipY,o)};e.name&&(a.name=e.name),await this._invokeAllAsync(async function(l){l.writeTexture&&await l.writeTexture(e,a)});let c=r.textures.push(a)-1;return s.textures.set(e,c),c}async processMaterialAsync(e){let n=this.cache,i=this.json;if(n.materials.has(e))return n.materials.get(e);if(e.isShaderMaterial)return console.warn("GLTFExporter: THREE.ShaderMaterial not supported."),null;i.materials||(i.materials=[]);let s={pbrMetallicRoughness:{}};e.isMeshStandardMaterial!==!0&&e.isMeshBasicMaterial!==!0&&console.warn("GLTFExporter: Use MeshStandardMaterial or MeshBasicMaterial for best results.");let r=e.color.toArray().concat([e.opacity]);if(to(r,[1,1,1,1])||(s.pbrMetallicRoughness.baseColorFactor=r),e.isMeshStandardMaterial?(s.pbrMetallicRoughness.metallicFactor=e.metalness,s.pbrMetallicRoughness.roughnessFactor=e.roughness):(s.pbrMetallicRoughness.metallicFactor=0,s.pbrMetallicRoughness.roughnessFactor=1),e.metalnessMap||e.roughnessMap){let a=await this.buildMetalRoughTextureAsync(e.metalnessMap,e.roughnessMap),c={index:await this.processTextureAsync(a),texCoord:a.channel};this.applyTextureTransform(c,a),s.pbrMetallicRoughness.metallicRoughnessTexture=c}if(e.map){let a={index:await this.processTextureAsync(e.map),texCoord:e.map.channel};this.applyTextureTransform(a,e.map),s.pbrMetallicRoughness.baseColorTexture=a}if(e.emissive){let a=e.emissive;if(Math.max(a.r,a.g,a.b)>0&&(s.emissiveFactor=e.emissive.toArray()),e.emissiveMap){let l={index:await this.processTextureAsync(e.emissiveMap),texCoord:e.emissiveMap.channel};this.applyTextureTransform(l,e.emissiveMap),s.emissiveTexture=l}}if(e.normalMap){let a={index:await this.processTextureAsync(e.normalMap),texCoord:e.normalMap.channel};e.normalScale&&e.normalScale.x!==1&&(a.scale=e.normalScale.x),this.applyTextureTransform(a,e.normalMap),s.normalTexture=a}if(e.aoMap){let a={index:await this.processTextureAsync(e.aoMap),texCoord:e.aoMap.channel};e.aoMapIntensity!==1&&(a.strength=e.aoMapIntensity),this.applyTextureTransform(a,e.aoMap),s.occlusionTexture=a}e.transparent?s.alphaMode="BLEND":e.alphaTest>0&&(s.alphaMode="MASK",s.alphaCutoff=e.alphaTest),e.side===Ln&&(s.doubleSided=!0),e.name!==""&&(s.name=e.name),this.serializeUserData(e,s),await this._invokeAllAsync(async function(a){a.writeMaterialAsync&&await a.writeMaterialAsync(e,s)});let o=i.materials.push(s)-1;return n.materials.set(e,o),o}async processMeshAsync(e){let n=this.cache,i=this.json,s=[e.geometry.uuid];if(Array.isArray(e.material))for(let _=0,E=e.material.length;_<E;_++)s.push(e.material[_].uuid);else s.push(e.material.uuid);let r=s.join(":");if(n.meshes.has(r))return n.meshes.get(r);let o=e.geometry,a;e.isLineSegments?a=Qe.LINES:e.isLineLoop?a=Qe.LINE_LOOP:e.isLine?a=Qe.LINE_STRIP:e.isPoints?a=Qe.POINTS:a=e.material.wireframe?Qe.LINES:Qe.TRIANGLES;let c={},l={},u=[],h=[],f={uv:"TEXCOORD_0",uv1:"TEXCOORD_1",uv2:"TEXCOORD_2",uv3:"TEXCOORD_3",color:"COLOR_0",skinWeight:"WEIGHTS_0",skinIndex:"JOINTS_0"},d=o.getAttribute("normal");d!==void 0&&!this.isNormalizedNormalAttribute(d)&&(console.warn("THREE.GLTFExporter: Creating normalized normal attribute from the non-normalized one."),o.setAttribute("normal",this.createNormalizedNormalAttribute(d)));let g=null;for(let _ in o.attributes){if(_.slice(0,5)==="morph")continue;let E=o.attributes[_];if(_=f[_]||_.toUpperCase(),/^(POSITION|NORMAL|TANGENT|TEXCOORD_\d+|COLOR_\d+|JOINTS_\d+|WEIGHTS_\d+)$/.test(_)||(_="_"+_),n.attributes.has(this.getUID(E))){l[_]=n.attributes.get(this.getUID(E));continue}g=null;let R=E.array;_==="JOINTS_0"&&!(R instanceof Uint16Array)&&!(R instanceof Uint8Array)?(console.warn('GLTFExporter: Attribute "skinIndex" converted to type UNSIGNED_SHORT.'),g=new Mt(new Uint16Array(R),E.itemSize,E.normalized)):(R instanceof Uint32Array||R instanceof Int32Array)&&!_.startsWith("_")&&(console.warn(`GLTFExporter: Attribute "${_}" converted to type FLOAT.`),g=gs.Utils.toFloat32BufferAttribute(E));let I=this.processAccessor(g||E,o);I!==null&&(_.startsWith("_")||this.detectMeshQuantization(_,E),l[_]=I,n.attributes.set(this.getUID(E),I))}if(d!==void 0&&o.setAttribute("normal",d),Object.keys(l).length===0)return null;if(e.morphTargetInfluences!==void 0&&e.morphTargetInfluences.length>0){let _=[],E=[],T={};if(e.morphTargetDictionary!==void 0)for(let R in e.morphTargetDictionary)T[e.morphTargetDictionary[R]]=R;for(let R=0;R<e.morphTargetInfluences.length;++R){let I={},M=!1;for(let y in o.morphAttributes){if(y!=="position"&&y!=="normal"){M||(console.warn("GLTFExporter: Only POSITION and NORMAL morph are supported."),M=!0);continue}let P=o.morphAttributes[y][R],O=y.toUpperCase(),V=o.attributes[y];if(n.attributes.has(this.getUID(P,!0))){I[O]=n.attributes.get(this.getUID(P,!0));continue}let q=P.clone();if(!o.morphTargetsRelative)for(let Y=0,X=P.count;Y<X;Y++)for(let te=0;te<P.itemSize;te++)te===0&&q.setX(Y,P.getX(Y)-V.getX(Y)),te===1&&q.setY(Y,P.getY(Y)-V.getY(Y)),te===2&&q.setZ(Y,P.getZ(Y)-V.getZ(Y)),te===3&&q.setW(Y,P.getW(Y)-V.getW(Y));I[O]=this.processAccessor(q,o),n.attributes.set(this.getUID(V,!0),I[O])}h.push(I),_.push(e.morphTargetInfluences[R]),e.morphTargetDictionary!==void 0&&E.push(T[R])}c.weights=_,E.length>0&&(c.extras={},c.extras.targetNames=E)}let x=Array.isArray(e.material);if(x&&o.groups.length===0)return null;let p=!1;if(x&&o.index===null){let _=[];for(let E=0,T=o.attributes.position.count;E<T;E++)_[E]=E;o.setIndex(_),p=!0}let m=x?e.material:[e.material],S=x?o.groups:[{materialIndex:0,start:void 0,count:void 0}];for(let _=0,E=S.length;_<E;_++){let T={mode:a,attributes:l};if(this.serializeUserData(o,T),h.length>0&&(T.targets=h),o.index!==null){let I=this.getUID(o.index);(S[_].start!==void 0||S[_].count!==void 0)&&(I+=":"+S[_].start+":"+S[_].count),n.attributes.has(I)?T.indices=n.attributes.get(I):(T.indices=this.processAccessor(o.index,o,S[_].start,S[_].count),n.attributes.set(I,T.indices)),T.indices===null&&delete T.indices}let R=await this.processMaterialAsync(m[S[_].materialIndex]);R!==null&&(T.material=R),u.push(T)}p===!0&&o.setIndex(null),c.primitives=u,i.meshes||(i.meshes=[]),await this._invokeAllAsync(function(_){_.writeMesh&&_.writeMesh(e,c)});let w=i.meshes.push(c)-1;return n.meshes.set(r,w),w}detectMeshQuantization(e,n){if(this.extensionsUsed[Hl])return;let i;switch(n.array.constructor){case Int8Array:i="byte";break;case Uint8Array:i="unsigned byte";break;case Int16Array:i="short";break;case Uint16Array:i="unsigned short";break;default:return}n.normalized&&(i+=" normalized");let s=e.split("_",1)[0];df[s]&&df[s].includes(i)&&(this.extensionsUsed[Hl]=!0,this.extensionsRequired[Hl]=!0)}processCamera(e){let n=this.json;n.cameras||(n.cameras=[]);let i=e.isOrthographicCamera,s={type:i?"orthographic":"perspective"};return i?s.orthographic={xmag:e.right*2,ymag:e.top*2,zfar:e.far<=0?.001:e.far,znear:e.near<0?0:e.near}:s.perspective={aspectRatio:e.aspect,yfov:gi.degToRad(e.fov),zfar:e.far<=0?.001:e.far,znear:e.near<0?0:e.near},e.name!==""&&(s.name=e.type),n.cameras.push(s)-1}processAnimation(e,n){let i=this.json,s=this.nodeMap;i.animations||(i.animations=[]),e=gs.Utils.mergeMorphTargetTracks(e.clone(),n);let r=e.tracks,o=[],a=[];for(let l=0;l<r.length;++l){let u=r[l],h=lt.parseTrackName(u.name),f=lt.findNode(n,h.nodeName),d=pf[h.propertyName];if(h.objectName==="bones"&&(f.isSkinnedMesh===!0?f=f.skeleton.getBoneByName(h.objectIndex):f=void 0),!f||!d){console.warn('THREE.GLTFExporter: Could not export animation track "%s".',u.name);continue}let g=1,x=u.values.length/u.times.length;d===pf.morphTargetInfluences&&(x/=f.morphTargetInfluences.length);let p;u.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline===!0?(p="CUBICSPLINE",x/=3):u.getInterpolation()===ts?p="STEP":p="LINEAR",a.push({input:this.processAccessor(new Mt(u.times,g)),output:this.processAccessor(new Mt(u.values,x)),interpolation:p}),o.push({sampler:a.length-1,target:{node:s.get(f),path:d}})}let c={name:e.name||"clip_"+i.animations.length,samplers:a,channels:o};return this.serializeUserData(e,c),i.animations.push(c),i.animations.length-1}processSkin(e){let n=this.json,i=this.nodeMap,s=n.nodes[i.get(e)],r=e.skeleton;if(r===void 0)return null;let o=e.skeleton.bones[0];if(o===void 0)return null;let a=[],c=new Float32Array(r.bones.length*16),l=new ot;for(let h=0;h<r.bones.length;++h)a.push(i.get(r.bones[h])),l.copy(r.boneInverses[h]),l.multiply(e.bindMatrix).toArray(c,h*16);return n.skins===void 0&&(n.skins=[]),n.skins.push({inverseBindMatrices:this.processAccessor(new Mt(c,16)),joints:a,skeleton:i.get(o)}),s.skin=n.skins.length-1}async processNodeAsync(e){let n=this.json,i=this.options,s=this.nodeMap;n.nodes||(n.nodes=[]);let r={};if(i.trs){let a=e.quaternion.toArray(),c=e.position.toArray(),l=e.scale.toArray();to(a,[0,0,0,1])||(r.rotation=a),to(c,[0,0,0])||(r.translation=c),to(l,[1,1,1])||(r.scale=l)}else e.matrixAutoUpdate&&e.updateMatrix(),Sg(e.matrix)===!1&&(r.matrix=e.matrix.elements);if(e.name!==""&&(r.name=String(e.name)),this.serializeUserData(e,r),e.isMesh||e.isLine||e.isPoints){let a=await this.processMeshAsync(e);a!==null&&(r.mesh=a)}else e.isCamera&&(r.camera=this.processCamera(e));e.isSkinnedMesh&&this.skins.push(e);let o=n.nodes.push(r)-1;if(s.set(e,o),e.children.length>0){let a=[];for(let c=0,l=e.children.length;c<l;c++){let u=e.children[c];if(u.visible||i.onlyVisible===!1){let h=await this.processNodeAsync(u);h!==null&&a.push(h)}}a.length>0&&(r.children=a)}return await this._invokeAllAsync(function(a){a.writeNode&&a.writeNode(e,r)}),o}async processSceneAsync(e){let n=this.json,i=this.options;n.scenes||(n.scenes=[],n.scene=0);let s={};e.name!==""&&(s.name=e.name),n.scenes.push(s);let r=[];for(let o=0,a=e.children.length;o<a;o++){let c=e.children[o];if(c.visible||i.onlyVisible===!1){let l=await this.processNodeAsync(c);l!==null&&r.push(l)}}r.length>0&&(s.nodes=r),this.serializeUserData(e,s)}async processObjectsAsync(e){let n=new di;n.name="AuxScene";for(let i=0;i<e.length;i++)n.children.push(e[i]);await this.processSceneAsync(n)}async processInputAsync(e){let n=this.options;e=e instanceof Array?e:[e],await this._invokeAllAsync(function(s){s.beforeParse&&s.beforeParse(e)});let i=[];for(let s=0;s<e.length;s++)e[s]instanceof di?await this.processSceneAsync(e[s]):i.push(e[s]);i.length>0&&await this.processObjectsAsync(i);for(let s=0;s<this.skins.length;++s)this.processSkin(this.skins[s]);for(let s=0;s<n.animations.length;++s)this.processAnimation(n.animations[s],e[0]);await this._invokeAllAsync(function(s){s.afterParse&&s.afterParse(e)})}async _invokeAllAsync(e){for(let n=0,i=this.plugins.length;n<i;n++)await e(this.plugins[n])}},Xl=class{constructor(e){this.writer=e,this.name="KHR_lights_punctual"}writeNode(e,n){if(!e.isLight)return;if(!e.isDirectionalLight&&!e.isPointLight&&!e.isSpotLight){console.warn("THREE.GLTFExporter: Only directional, point, and spot lights are supported.",e);return}let i=this.writer,s=i.json,r=i.extensionsUsed,o={};e.name&&(o.name=e.name),o.color=e.color.toArray(),o.intensity=e.intensity,e.isDirectionalLight?o.type="directional":e.isPointLight?(o.type="point",e.distance>0&&(o.range=e.distance)):e.isSpotLight&&(o.type="spot",e.distance>0&&(o.range=e.distance),o.spot={},o.spot.innerConeAngle=(1-e.penumbra)*e.angle,o.spot.outerConeAngle=e.angle),e.decay!==void 0&&e.decay!==2&&console.warn("THREE.GLTFExporter: Light decay may be lost. glTF is physically-based, and expects light.decay=2."),e.target&&(e.target.parent!==e||e.target.position.x!==0||e.target.position.y!==0||e.target.position.z!==-1)&&console.warn("THREE.GLTFExporter: Light direction may be lost. For best results, make light.target a child of the light with position 0,0,-1."),r[this.name]||(s.extensions=s.extensions||{},s.extensions[this.name]={lights:[]},r[this.name]=!0);let a=s.extensions[this.name].lights;a.push(o),n.extensions=n.extensions||{},n.extensions[this.name]={light:a.length-1}}},ql=class{constructor(e){this.writer=e,this.name="KHR_materials_unlit"}async writeMaterialAsync(e,n){if(!e.isMeshBasicMaterial)return;let s=this.writer.extensionsUsed;n.extensions=n.extensions||{},n.extensions[this.name]={},s[this.name]=!0,n.pbrMetallicRoughness.metallicFactor=0,n.pbrMetallicRoughness.roughnessFactor=.9}},Yl=class{constructor(e){this.writer=e,this.name="KHR_materials_clearcoat"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.clearcoat===0)return;let i=this.writer,s=i.extensionsUsed,r={};if(r.clearcoatFactor=e.clearcoat,e.clearcoatMap){let o={index:await i.processTextureAsync(e.clearcoatMap),texCoord:e.clearcoatMap.channel};i.applyTextureTransform(o,e.clearcoatMap),r.clearcoatTexture=o}if(r.clearcoatRoughnessFactor=e.clearcoatRoughness,e.clearcoatRoughnessMap){let o={index:await i.processTextureAsync(e.clearcoatRoughnessMap),texCoord:e.clearcoatRoughnessMap.channel};i.applyTextureTransform(o,e.clearcoatRoughnessMap),r.clearcoatRoughnessTexture=o}if(e.clearcoatNormalMap){let o={index:await i.processTextureAsync(e.clearcoatNormalMap),texCoord:e.clearcoatNormalMap.channel};e.clearcoatNormalScale.x!==1&&(o.scale=e.clearcoatNormalScale.x),i.applyTextureTransform(o,e.clearcoatNormalMap),r.clearcoatNormalTexture=o}n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},Zl=class{constructor(e){this.writer=e,this.name="KHR_materials_dispersion"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.dispersion===0)return;let s=this.writer.extensionsUsed,r={};r.dispersion=e.dispersion,n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},Kl=class{constructor(e){this.writer=e,this.name="KHR_materials_iridescence"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.iridescence===0)return;let i=this.writer,s=i.extensionsUsed,r={};if(r.iridescenceFactor=e.iridescence,e.iridescenceMap){let o={index:await i.processTextureAsync(e.iridescenceMap),texCoord:e.iridescenceMap.channel};i.applyTextureTransform(o,e.iridescenceMap),r.iridescenceTexture=o}if(r.iridescenceIor=e.iridescenceIOR,r.iridescenceThicknessMinimum=e.iridescenceThicknessRange[0],r.iridescenceThicknessMaximum=e.iridescenceThicknessRange[1],e.iridescenceThicknessMap){let o={index:await i.processTextureAsync(e.iridescenceThicknessMap),texCoord:e.iridescenceThicknessMap.channel};i.applyTextureTransform(o,e.iridescenceThicknessMap),r.iridescenceThicknessTexture=o}n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},Jl=class{constructor(e){this.writer=e,this.name="KHR_materials_transmission"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.transmission===0)return;let i=this.writer,s=i.extensionsUsed,r={};if(r.transmissionFactor=e.transmission,e.transmissionMap){let o={index:await i.processTextureAsync(e.transmissionMap),texCoord:e.transmissionMap.channel};i.applyTextureTransform(o,e.transmissionMap),r.transmissionTexture=o}n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},jl=class{constructor(e){this.writer=e,this.name="KHR_materials_volume"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.transmission===0)return;let i=this.writer,s=i.extensionsUsed,r={};if(r.thicknessFactor=e.thickness,e.thicknessMap){let o={index:await i.processTextureAsync(e.thicknessMap),texCoord:e.thicknessMap.channel};i.applyTextureTransform(o,e.thicknessMap),r.thicknessTexture=o}e.attenuationDistance!==1/0&&(r.attenuationDistance=e.attenuationDistance),r.attenuationColor=e.attenuationColor.toArray(),n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},$l=class{constructor(e){this.writer=e,this.name="KHR_materials_ior"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.ior===1.5)return;let s=this.writer.extensionsUsed,r={};r.ior=e.ior,n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},Ql=class{constructor(e){this.writer=e,this.name="KHR_materials_specular"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.specularIntensity===1&&e.specularColor.equals(xg)&&!e.specularIntensityMap&&!e.specularColorMap)return;let i=this.writer,s=i.extensionsUsed,r={};if(e.specularIntensityMap){let o={index:await i.processTextureAsync(e.specularIntensityMap),texCoord:e.specularIntensityMap.channel};i.applyTextureTransform(o,e.specularIntensityMap),r.specularTexture=o}if(e.specularColorMap){let o={index:await i.processTextureAsync(e.specularColorMap),texCoord:e.specularColorMap.channel};i.applyTextureTransform(o,e.specularColorMap),r.specularColorTexture=o}r.specularFactor=e.specularIntensity,r.specularColorFactor=e.specularColor.toArray(),n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},kl=class{constructor(e){this.writer=e,this.name="KHR_materials_sheen"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.sheen==0)return;let i=this.writer,s=i.extensionsUsed,r={};if(e.sheenRoughnessMap){let o={index:await i.processTextureAsync(e.sheenRoughnessMap),texCoord:e.sheenRoughnessMap.channel};i.applyTextureTransform(o,e.sheenRoughnessMap),r.sheenRoughnessTexture=o}if(e.sheenColorMap){let o={index:await i.processTextureAsync(e.sheenColorMap),texCoord:e.sheenColorMap.channel};i.applyTextureTransform(o,e.sheenColorMap),r.sheenColorTexture=o}r.sheenRoughnessFactor=e.sheenRoughness,r.sheenColorFactor=e.sheenColor.toArray(),n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},eh=class{constructor(e){this.writer=e,this.name="KHR_materials_anisotropy"}async writeMaterialAsync(e,n){if(!e.isMeshPhysicalMaterial||e.anisotropy==0)return;let i=this.writer,s=i.extensionsUsed,r={};if(e.anisotropyMap){let o={index:await i.processTextureAsync(e.anisotropyMap)};i.applyTextureTransform(o,e.anisotropyMap),r.anisotropyTexture=o}r.anisotropyStrength=e.anisotropy,r.anisotropyRotation=e.anisotropyRotation,n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},th=class{constructor(e){this.writer=e,this.name="KHR_materials_emissive_strength"}async writeMaterialAsync(e,n){if(!e.isMeshStandardMaterial||e.emissiveIntensity===1)return;let s=this.writer.extensionsUsed,r={};r.emissiveStrength=e.emissiveIntensity,n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},nh=class{constructor(e){this.writer=e,this.name="EXT_materials_bump"}async writeMaterialAsync(e,n){if(!e.isMeshStandardMaterial||e.bumpScale===1&&!e.bumpMap)return;let i=this.writer,s=i.extensionsUsed,r={};if(e.bumpMap){let o={index:await i.processTextureAsync(e.bumpMap),texCoord:e.bumpMap.channel};i.applyTextureTransform(o,e.bumpMap),r.bumpTexture=o}r.bumpFactor=e.bumpScale,n.extensions=n.extensions||{},n.extensions[this.name]=r,s[this.name]=!0}},ih=class{constructor(e){this.writer=e,this.name="EXT_mesh_gpu_instancing"}writeNode(e,n){if(!e.isInstancedMesh)return;let i=this.writer,s=e,r=new Float32Array(s.count*3),o=new Float32Array(s.count*4),a=new Float32Array(s.count*3),c=new ot,l=new U,u=new jt,h=new U;for(let d=0;d<s.count;d++)s.getMatrixAt(d,c),c.decompose(l,u,h),l.toArray(r,d*3),u.toArray(o,d*4),h.toArray(a,d*3);let f={TRANSLATION:i.processAccessor(new Mt(r,3)),ROTATION:i.processAccessor(new Mt(o,4)),SCALE:i.processAccessor(new Mt(a,3))};s.instanceColor&&(f._COLOR_0=i.processAccessor(s.instanceColor)),n.extensions=n.extensions||{},n.extensions[this.name]={attributes:f},i.extensionsUsed[this.name]=!0,i.extensionsRequired[this.name]=!0}};gs.Utils={insertKeyframe:function(t,e){let i=t.getValueSize(),s=new t.TimeBufferType(t.times.length+1),r=new t.ValueBufferType(t.values.length+i),o=t.createInterpolant(new t.ValueBufferType(i)),a;if(t.times.length===0){s[0]=e;for(let c=0;c<i;c++)r[c]=0;a=0}else if(e<t.times[0]){if(Math.abs(t.times[0]-e)<.001)return 0;s[0]=e,s.set(t.times,1),r.set(o.evaluate(e),0),r.set(t.values,i),a=0}else if(e>t.times[t.times.length-1]){if(Math.abs(t.times[t.times.length-1]-e)<.001)return t.times.length-1;s[s.length-1]=e,s.set(t.times,0),r.set(t.values,0),r.set(o.evaluate(e),t.values.length),a=s.length-1}else for(let c=0;c<t.times.length;c++){if(Math.abs(t.times[c]-e)<.001)return c;if(t.times[c]<e&&t.times[c+1]>e){s.set(t.times.slice(0,c+1),0),s[c+1]=e,s.set(t.times.slice(c+1),c+2),r.set(t.values.slice(0,(c+1)*i),0),r.set(o.evaluate(e),(c+1)*i),r.set(t.values.slice((c+1)*i),(c+2)*i),a=c+1;break}}return t.times=s,t.values=r,a},mergeMorphTargetTracks:function(t,e){let n=[],i={},s=t.tracks;for(let r=0;r<s.length;++r){let o=s[r],a=lt.parseTrackName(o.name),c=lt.findNode(e,a.nodeName);if(a.propertyName!=="morphTargetInfluences"||a.propertyIndex===void 0){n.push(o);continue}if(o.createInterpolant!==o.InterpolantFactoryMethodDiscrete&&o.createInterpolant!==o.InterpolantFactoryMethodLinear){if(o.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline)throw new Error("THREE.GLTFExporter: Cannot merge tracks with glTF CUBICSPLINE interpolation.");console.warn("THREE.GLTFExporter: Morph target interpolation mode not yet supported. Using LINEAR instead."),o=o.clone(),o.setInterpolation(Zs)}let l=c.morphTargetInfluences.length,u=c.morphTargetDictionary[a.propertyIndex];if(u===void 0)throw new Error("THREE.GLTFExporter: Morph target name not found: "+a.propertyIndex);let h;if(i[c.uuid]===void 0){h=o.clone();let d=new h.ValueBufferType(l*h.times.length);for(let g=0;g<h.times.length;g++)d[g*l+u]=h.values[g];h.name=(a.nodeName||"")+".morphTargetInfluences",h.values=d,i[c.uuid]=h,n.push(h);continue}let f=o.createInterpolant(new o.ValueBufferType(1));h=i[c.uuid];for(let d=0;d<h.times.length;d++)h.values[d*l+u]=f.evaluate(h.times[d]);for(let d=0;d<o.times.length;d++){let g=this.insertKeyframe(h,o.times[d]);h.values[g*l+u]=o.values[d]}}return t.tracks=n,t},toFloat32BufferAttribute:function(t){let e=new Mt(new Float32Array(t.count*t.itemSize),t.itemSize,!1);if(!t.normalized&&!t.isInterleavedBufferAttribute)return e.array.set(t.array),e;for(let n=0,i=t.count;n<i;n++)for(let s=0;s<t.itemSize;s++)e.setComponent(n,s,t.getComponent(n,s));return e}};async function bf(t,e,n,i,s){let r=t.clone();r.deleteAttribute("electric");let o=r.getAttribute("normal"),a=r.getAttribute("color"),c=new Pt(new Float32Array(o.count*3),3),l=new Pt(new Float32Array(a.count*3),3),u=new U;for(let p=0;p<o.count;p++)u.fromBufferAttribute(o,p).normalize(),u.lengthSq()===0&&u.set(0,1,0),c.setXYZ(p,u.x,u.y,u.z),l.setXYZ(p,a.getX(p),a.getY(p),a.getZ(p));r.setAttribute("normal",c),r.setAttribute("color",l);let h=[new wn({name:"Masonry",vertexColors:!0,roughness:.87}),new wn({name:"Glazing",vertexColors:!0,roughness:.22,metalness:.18}),new wn({name:"Metal",vertexColors:!0,roughness:.37,metalness:.45}),new wn({name:"Lighting",vertexColors:!0,emissive:5256987})],f=r.getAttribute("surface"),d=h.map(()=>[]);for(let p=0;p<r.index.count;p+=3){let m=r.index.getX(p),S=f.getZ(m),w=S===2?3:S===7?2:[1,11,15,17].includes(S)?1:0;d[w].push(m,r.index.getX(p+1),r.index.getX(p+2))}r.setIndex(d.flat());let g=0;d.forEach((p,m)=>{p.length&&r.addGroup(g,p.length,m),g+=p.length});let x=new Ut(r,h);x.name=e.label,x.userData={id:e.id,footprint:e.size,mirrored:n,open:i,lod:s?"far":"near",unit:"tile",front:"+Z",portal:{...e.portal,u:e.portal.u*(n?-1:1)}};try{let p=await new gs().parseAsync(x,{binary:!0}),m=URL.createObjectURL(new Blob([p],{type:"model/gltf-binary"})),S=document.createElement("a");S.href=m,S.download=["isocity",e.id.replaceAll(":","-"),s?"far":"near",n?"mirror":"",i?"open":""].filter(Boolean).join("-")+".glb",S.click(),setTimeout(()=>URL.revokeObjectURL(m),2e3)}finally{r.dispose(),h.forEach(p=>p.dispose())}}var yf={type:"change"},rh={type:"start"},Mf={type:"end"},sc=new $s,vf=new Pn,Tg=Math.cos(70*gi.DEG2RAD),Ot=new U,fn=2*Math.PI,ft={NONE:-1,ROTATE:0,DOLLY:1,PAN:2,TOUCH_ROTATE:3,TOUCH_PAN:4,TOUCH_DOLLY_PAN:5,TOUCH_DOLLY_ROTATE:6},sh=1e-6,no=class extends Zr{constructor(e,n=null){super(e,n),this.state=ft.NONE,this.target=new U,this.cursor=new U,this.minDistance=0,this.maxDistance=1/0,this.minZoom=0,this.maxZoom=1/0,this.minTargetRadius=0,this.maxTargetRadius=1/0,this.minPolarAngle=0,this.maxPolarAngle=Math.PI,this.minAzimuthAngle=-1/0,this.maxAzimuthAngle=1/0,this.enableDamping=!1,this.dampingFactor=.05,this.enableZoom=!0,this.zoomSpeed=1,this.enableRotate=!0,this.rotateSpeed=1,this.keyRotateSpeed=1,this.enablePan=!0,this.panSpeed=1,this.screenSpacePanning=!0,this.keyPanSpeed=7,this.zoomToCursor=!1,this.autoRotate=!1,this.autoRotateSpeed=2,this.keys={LEFT:"ArrowLeft",UP:"ArrowUp",RIGHT:"ArrowRight",BOTTOM:"ArrowDown"},this.mouseButtons={LEFT:Fi.ROTATE,MIDDLE:Fi.DOLLY,RIGHT:Fi.PAN},this.touches={ONE:Oi.ROTATE,TWO:Oi.DOLLY_PAN},this.target0=this.target.clone(),this.position0=this.object.position.clone(),this.zoom0=this.object.zoom,this._domElementKeyEvents=null,this._lastPosition=new U,this._lastQuaternion=new jt,this._lastTargetPosition=new U,this._quat=new jt().setFromUnitVectors(e.up,new U(0,1,0)),this._quatInverse=this._quat.clone().invert(),this._spherical=new tr,this._sphericalDelta=new tr,this._scale=1,this._panOffset=new U,this._rotateStart=new Ve,this._rotateEnd=new Ve,this._rotateDelta=new Ve,this._panStart=new Ve,this._panEnd=new Ve,this._panDelta=new Ve,this._dollyStart=new Ve,this._dollyEnd=new Ve,this._dollyDelta=new Ve,this._dollyDirection=new U,this._mouse=new Ve,this._performCursorZoom=!1,this._pointers=[],this._pointerPositions={},this._controlActive=!1,this._onPointerMove=Rg.bind(this),this._onPointerDown=Ag.bind(this),this._onPointerUp=Cg.bind(this),this._onContextMenu=Fg.bind(this),this._onMouseWheel=Dg.bind(this),this._onKeyDown=Lg.bind(this),this._onTouchStart=Ug.bind(this),this._onTouchMove=Ng.bind(this),this._onMouseDown=Ig.bind(this),this._onMouseMove=Pg.bind(this),this._interceptControlDown=Og.bind(this),this._interceptControlUp=Bg.bind(this),this.domElement!==null&&this.connect(this.domElement),this.update()}connect(e){super.connect(e),this.domElement.addEventListener("pointerdown",this._onPointerDown),this.domElement.addEventListener("pointercancel",this._onPointerUp),this.domElement.addEventListener("contextmenu",this._onContextMenu),this.domElement.addEventListener("wheel",this._onMouseWheel,{passive:!1}),this.domElement.getRootNode().addEventListener("keydown",this._interceptControlDown,{passive:!0,capture:!0}),this.domElement.style.touchAction="none"}disconnect(){this.domElement.removeEventListener("pointerdown",this._onPointerDown),this.domElement.removeEventListener("pointermove",this._onPointerMove),this.domElement.removeEventListener("pointerup",this._onPointerUp),this.domElement.removeEventListener("pointercancel",this._onPointerUp),this.domElement.removeEventListener("wheel",this._onMouseWheel),this.domElement.removeEventListener("contextmenu",this._onContextMenu),this.stopListenToKeyEvents(),this.domElement.getRootNode().removeEventListener("keydown",this._interceptControlDown,{capture:!0}),this.domElement.style.touchAction="auto"}dispose(){this.disconnect()}getPolarAngle(){return this._spherical.phi}getAzimuthalAngle(){return this._spherical.theta}getDistance(){return this.object.position.distanceTo(this.target)}listenToKeyEvents(e){e.addEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=e}stopListenToKeyEvents(){this._domElementKeyEvents!==null&&(this._domElementKeyEvents.removeEventListener("keydown",this._onKeyDown),this._domElementKeyEvents=null)}saveState(){this.target0.copy(this.target),this.position0.copy(this.object.position),this.zoom0=this.object.zoom}reset(){this.target.copy(this.target0),this.object.position.copy(this.position0),this.object.zoom=this.zoom0,this.object.updateProjectionMatrix(),this.dispatchEvent(yf),this.update(),this.state=ft.NONE}update(e=null){let n=this.object.position;Ot.copy(n).sub(this.target),Ot.applyQuaternion(this._quat),this._spherical.setFromVector3(Ot),this.autoRotate&&this.state===ft.NONE&&this._rotateLeft(this._getAutoRotationAngle(e)),this.enableDamping?(this._spherical.theta+=this._sphericalDelta.theta*this.dampingFactor,this._spherical.phi+=this._sphericalDelta.phi*this.dampingFactor):(this._spherical.theta+=this._sphericalDelta.theta,this._spherical.phi+=this._sphericalDelta.phi);let i=this.minAzimuthAngle,s=this.maxAzimuthAngle;isFinite(i)&&isFinite(s)&&(i<-Math.PI?i+=fn:i>Math.PI&&(i-=fn),s<-Math.PI?s+=fn:s>Math.PI&&(s-=fn),i<=s?this._spherical.theta=Math.max(i,Math.min(s,this._spherical.theta)):this._spherical.theta=this._spherical.theta>(i+s)/2?Math.max(i,this._spherical.theta):Math.min(s,this._spherical.theta)),this._spherical.phi=Math.max(this.minPolarAngle,Math.min(this.maxPolarAngle,this._spherical.phi)),this._spherical.makeSafe(),this.enableDamping===!0?this.target.addScaledVector(this._panOffset,this.dampingFactor):this.target.add(this._panOffset),this.target.sub(this.cursor),this.target.clampLength(this.minTargetRadius,this.maxTargetRadius),this.target.add(this.cursor);let r=!1;if(this.zoomToCursor&&this._performCursorZoom||this.object.isOrthographicCamera)this._spherical.radius=this._clampDistance(this._spherical.radius);else{let o=this._spherical.radius;this._spherical.radius=this._clampDistance(this._spherical.radius*this._scale),r=o!=this._spherical.radius}if(Ot.setFromSpherical(this._spherical),Ot.applyQuaternion(this._quatInverse),n.copy(this.target).add(Ot),this.object.lookAt(this.target),this.enableDamping===!0?(this._sphericalDelta.theta*=1-this.dampingFactor,this._sphericalDelta.phi*=1-this.dampingFactor,this._panOffset.multiplyScalar(1-this.dampingFactor)):(this._sphericalDelta.set(0,0,0),this._panOffset.set(0,0,0)),this.zoomToCursor&&this._performCursorZoom){let o=null;if(this.object.isPerspectiveCamera){let a=Ot.length();o=this._clampDistance(a*this._scale);let c=a-o;this.object.position.addScaledVector(this._dollyDirection,c),this.object.updateMatrixWorld(),r=!!c}else if(this.object.isOrthographicCamera){let a=new U(this._mouse.x,this._mouse.y,0);a.unproject(this.object);let c=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),this.object.updateProjectionMatrix(),r=c!==this.object.zoom;let l=new U(this._mouse.x,this._mouse.y,0);l.unproject(this.object),this.object.position.sub(l).add(a),this.object.updateMatrixWorld(),o=Ot.length()}else console.warn("WARNING: OrbitControls.js encountered an unknown camera type - zoom to cursor disabled."),this.zoomToCursor=!1;o!==null&&(this.screenSpacePanning?this.target.set(0,0,-1).transformDirection(this.object.matrix).multiplyScalar(o).add(this.object.position):(sc.origin.copy(this.object.position),sc.direction.set(0,0,-1).transformDirection(this.object.matrix),Math.abs(this.object.up.dot(sc.direction))<Tg?this.object.lookAt(this.target):(vf.setFromNormalAndCoplanarPoint(this.object.up,this.target),sc.intersectPlane(vf,this.target))))}else if(this.object.isOrthographicCamera){let o=this.object.zoom;this.object.zoom=Math.max(this.minZoom,Math.min(this.maxZoom,this.object.zoom/this._scale)),o!==this.object.zoom&&(this.object.updateProjectionMatrix(),r=!0)}return this._scale=1,this._performCursorZoom=!1,r||this._lastPosition.distanceToSquared(this.object.position)>sh||8*(1-this._lastQuaternion.dot(this.object.quaternion))>sh||this._lastTargetPosition.distanceToSquared(this.target)>sh?(this.dispatchEvent(yf),this._lastPosition.copy(this.object.position),this._lastQuaternion.copy(this.object.quaternion),this._lastTargetPosition.copy(this.target),!0):!1}_getAutoRotationAngle(e){return e!==null?fn/60*this.autoRotateSpeed*e:fn/60/60*this.autoRotateSpeed}_getZoomScale(e){let n=Math.abs(e*.01);return Math.pow(.95,this.zoomSpeed*n)}_rotateLeft(e){this._sphericalDelta.theta-=e}_rotateUp(e){this._sphericalDelta.phi-=e}_panLeft(e,n){Ot.setFromMatrixColumn(n,0),Ot.multiplyScalar(-e),this._panOffset.add(Ot)}_panUp(e,n){this.screenSpacePanning===!0?Ot.setFromMatrixColumn(n,1):(Ot.setFromMatrixColumn(n,0),Ot.crossVectors(this.object.up,Ot)),Ot.multiplyScalar(e),this._panOffset.add(Ot)}_pan(e,n){let i=this.domElement;if(this.object.isPerspectiveCamera){let s=this.object.position;Ot.copy(s).sub(this.target);let r=Ot.length();r*=Math.tan(this.object.fov/2*Math.PI/180),this._panLeft(2*e*r/i.clientHeight,this.object.matrix),this._panUp(2*n*r/i.clientHeight,this.object.matrix)}else this.object.isOrthographicCamera?(this._panLeft(e*(this.object.right-this.object.left)/this.object.zoom/i.clientWidth,this.object.matrix),this._panUp(n*(this.object.top-this.object.bottom)/this.object.zoom/i.clientHeight,this.object.matrix)):(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - pan disabled."),this.enablePan=!1)}_dollyOut(e){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale/=e:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_dollyIn(e){this.object.isPerspectiveCamera||this.object.isOrthographicCamera?this._scale*=e:(console.warn("WARNING: OrbitControls.js encountered an unknown camera type - dolly/zoom disabled."),this.enableZoom=!1)}_updateZoomParameters(e,n){if(!this.zoomToCursor)return;this._performCursorZoom=!0;let i=this.domElement.getBoundingClientRect(),s=e-i.left,r=n-i.top,o=i.width,a=i.height;this._mouse.x=s/o*2-1,this._mouse.y=-(r/a)*2+1,this._dollyDirection.set(this._mouse.x,this._mouse.y,1).unproject(this.object).sub(this.object.position).normalize()}_clampDistance(e){return Math.max(this.minDistance,Math.min(this.maxDistance,e))}_handleMouseDownRotate(e){this._rotateStart.set(e.clientX,e.clientY)}_handleMouseDownDolly(e){this._updateZoomParameters(e.clientX,e.clientX),this._dollyStart.set(e.clientX,e.clientY)}_handleMouseDownPan(e){this._panStart.set(e.clientX,e.clientY)}_handleMouseMoveRotate(e){this._rotateEnd.set(e.clientX,e.clientY),this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);let n=this.domElement;this._rotateLeft(fn*this._rotateDelta.x/n.clientHeight),this._rotateUp(fn*this._rotateDelta.y/n.clientHeight),this._rotateStart.copy(this._rotateEnd),this.update()}_handleMouseMoveDolly(e){this._dollyEnd.set(e.clientX,e.clientY),this._dollyDelta.subVectors(this._dollyEnd,this._dollyStart),this._dollyDelta.y>0?this._dollyOut(this._getZoomScale(this._dollyDelta.y)):this._dollyDelta.y<0&&this._dollyIn(this._getZoomScale(this._dollyDelta.y)),this._dollyStart.copy(this._dollyEnd),this.update()}_handleMouseMovePan(e){this._panEnd.set(e.clientX,e.clientY),this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd),this.update()}_handleMouseWheel(e){this._updateZoomParameters(e.clientX,e.clientY),e.deltaY<0?this._dollyIn(this._getZoomScale(e.deltaY)):e.deltaY>0&&this._dollyOut(this._getZoomScale(e.deltaY)),this.update()}_handleKeyDown(e){let n=!1;switch(e.code){case this.keys.UP:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateUp(fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,this.keyPanSpeed),n=!0;break;case this.keys.BOTTOM:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateUp(-fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(0,-this.keyPanSpeed),n=!0;break;case this.keys.LEFT:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateLeft(fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(this.keyPanSpeed,0),n=!0;break;case this.keys.RIGHT:e.ctrlKey||e.metaKey||e.shiftKey?this.enableRotate&&this._rotateLeft(-fn*this.keyRotateSpeed/this.domElement.clientHeight):this.enablePan&&this._pan(-this.keyPanSpeed,0),n=!0;break}n&&(e.preventDefault(),this.update())}_handleTouchStartRotate(e){if(this._pointers.length===1)this._rotateStart.set(e.pageX,e.pageY);else{let n=this._getSecondPointerPosition(e),i=.5*(e.pageX+n.x),s=.5*(e.pageY+n.y);this._rotateStart.set(i,s)}}_handleTouchStartPan(e){if(this._pointers.length===1)this._panStart.set(e.pageX,e.pageY);else{let n=this._getSecondPointerPosition(e),i=.5*(e.pageX+n.x),s=.5*(e.pageY+n.y);this._panStart.set(i,s)}}_handleTouchStartDolly(e){let n=this._getSecondPointerPosition(e),i=e.pageX-n.x,s=e.pageY-n.y,r=Math.sqrt(i*i+s*s);this._dollyStart.set(0,r)}_handleTouchStartDollyPan(e){this.enableZoom&&this._handleTouchStartDolly(e),this.enablePan&&this._handleTouchStartPan(e)}_handleTouchStartDollyRotate(e){this.enableZoom&&this._handleTouchStartDolly(e),this.enableRotate&&this._handleTouchStartRotate(e)}_handleTouchMoveRotate(e){if(this._pointers.length==1)this._rotateEnd.set(e.pageX,e.pageY);else{let i=this._getSecondPointerPosition(e),s=.5*(e.pageX+i.x),r=.5*(e.pageY+i.y);this._rotateEnd.set(s,r)}this._rotateDelta.subVectors(this._rotateEnd,this._rotateStart).multiplyScalar(this.rotateSpeed);let n=this.domElement;this._rotateLeft(fn*this._rotateDelta.x/n.clientHeight),this._rotateUp(fn*this._rotateDelta.y/n.clientHeight),this._rotateStart.copy(this._rotateEnd)}_handleTouchMovePan(e){if(this._pointers.length===1)this._panEnd.set(e.pageX,e.pageY);else{let n=this._getSecondPointerPosition(e),i=.5*(e.pageX+n.x),s=.5*(e.pageY+n.y);this._panEnd.set(i,s)}this._panDelta.subVectors(this._panEnd,this._panStart).multiplyScalar(this.panSpeed),this._pan(this._panDelta.x,this._panDelta.y),this._panStart.copy(this._panEnd)}_handleTouchMoveDolly(e){let n=this._getSecondPointerPosition(e),i=e.pageX-n.x,s=e.pageY-n.y,r=Math.sqrt(i*i+s*s);this._dollyEnd.set(0,r),this._dollyDelta.set(0,Math.pow(this._dollyEnd.y/this._dollyStart.y,this.zoomSpeed)),this._dollyOut(this._dollyDelta.y),this._dollyStart.copy(this._dollyEnd);let o=(e.pageX+n.x)*.5,a=(e.pageY+n.y)*.5;this._updateZoomParameters(o,a)}_handleTouchMoveDollyPan(e){this.enableZoom&&this._handleTouchMoveDolly(e),this.enablePan&&this._handleTouchMovePan(e)}_handleTouchMoveDollyRotate(e){this.enableZoom&&this._handleTouchMoveDolly(e),this.enableRotate&&this._handleTouchMoveRotate(e)}_addPointer(e){this._pointers.push(e.pointerId)}_removePointer(e){delete this._pointerPositions[e.pointerId];for(let n=0;n<this._pointers.length;n++)if(this._pointers[n]==e.pointerId){this._pointers.splice(n,1);return}}_isTrackingPointer(e){for(let n=0;n<this._pointers.length;n++)if(this._pointers[n]==e.pointerId)return!0;return!1}_trackPointer(e){let n=this._pointerPositions[e.pointerId];n===void 0&&(n=new Ve,this._pointerPositions[e.pointerId]=n),n.set(e.pageX,e.pageY)}_getSecondPointerPosition(e){let n=e.pointerId===this._pointers[0]?this._pointers[1]:this._pointers[0];return this._pointerPositions[n]}_customWheelEvent(e){let n=e.deltaMode,i={clientX:e.clientX,clientY:e.clientY,deltaY:e.deltaY};switch(n){case 1:i.deltaY*=16;break;case 2:i.deltaY*=100;break}return e.ctrlKey&&!this._controlActive&&(i.deltaY*=10),i}};function Ag(t){this.enabled!==!1&&(this._pointers.length===0&&(this.domElement.setPointerCapture(t.pointerId),this.domElement.addEventListener("pointermove",this._onPointerMove),this.domElement.addEventListener("pointerup",this._onPointerUp)),!this._isTrackingPointer(t)&&(this._addPointer(t),t.pointerType==="touch"?this._onTouchStart(t):this._onMouseDown(t)))}function Rg(t){this.enabled!==!1&&(t.pointerType==="touch"?this._onTouchMove(t):this._onMouseMove(t))}function Cg(t){switch(this._removePointer(t),this._pointers.length){case 0:this.domElement.releasePointerCapture(t.pointerId),this.domElement.removeEventListener("pointermove",this._onPointerMove),this.domElement.removeEventListener("pointerup",this._onPointerUp),this.dispatchEvent(Mf),this.state=ft.NONE;break;case 1:let e=this._pointers[0],n=this._pointerPositions[e];this._onTouchStart({pointerId:e,pageX:n.x,pageY:n.y});break}}function Ig(t){let e;switch(t.button){case 0:e=this.mouseButtons.LEFT;break;case 1:e=this.mouseButtons.MIDDLE;break;case 2:e=this.mouseButtons.RIGHT;break;default:e=-1}switch(e){case Fi.DOLLY:if(this.enableZoom===!1)return;this._handleMouseDownDolly(t),this.state=ft.DOLLY;break;case Fi.ROTATE:if(t.ctrlKey||t.metaKey||t.shiftKey){if(this.enablePan===!1)return;this._handleMouseDownPan(t),this.state=ft.PAN}else{if(this.enableRotate===!1)return;this._handleMouseDownRotate(t),this.state=ft.ROTATE}break;case Fi.PAN:if(t.ctrlKey||t.metaKey||t.shiftKey){if(this.enableRotate===!1)return;this._handleMouseDownRotate(t),this.state=ft.ROTATE}else{if(this.enablePan===!1)return;this._handleMouseDownPan(t),this.state=ft.PAN}break;default:this.state=ft.NONE}this.state!==ft.NONE&&this.dispatchEvent(rh)}function Pg(t){switch(this.state){case ft.ROTATE:if(this.enableRotate===!1)return;this._handleMouseMoveRotate(t);break;case ft.DOLLY:if(this.enableZoom===!1)return;this._handleMouseMoveDolly(t);break;case ft.PAN:if(this.enablePan===!1)return;this._handleMouseMovePan(t);break}}function Dg(t){this.enabled===!1||this.enableZoom===!1||this.state!==ft.NONE||(t.preventDefault(),this.dispatchEvent(rh),this._handleMouseWheel(this._customWheelEvent(t)),this.dispatchEvent(Mf))}function Lg(t){this.enabled!==!1&&this._handleKeyDown(t)}function Ug(t){switch(this._trackPointer(t),this._pointers.length){case 1:switch(this.touches.ONE){case Oi.ROTATE:if(this.enableRotate===!1)return;this._handleTouchStartRotate(t),this.state=ft.TOUCH_ROTATE;break;case Oi.PAN:if(this.enablePan===!1)return;this._handleTouchStartPan(t),this.state=ft.TOUCH_PAN;break;default:this.state=ft.NONE}break;case 2:switch(this.touches.TWO){case Oi.DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchStartDollyPan(t),this.state=ft.TOUCH_DOLLY_PAN;break;case Oi.DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchStartDollyRotate(t),this.state=ft.TOUCH_DOLLY_ROTATE;break;default:this.state=ft.NONE}break;default:this.state=ft.NONE}this.state!==ft.NONE&&this.dispatchEvent(rh)}function Ng(t){switch(this._trackPointer(t),this.state){case ft.TOUCH_ROTATE:if(this.enableRotate===!1)return;this._handleTouchMoveRotate(t),this.update();break;case ft.TOUCH_PAN:if(this.enablePan===!1)return;this._handleTouchMovePan(t),this.update();break;case ft.TOUCH_DOLLY_PAN:if(this.enableZoom===!1&&this.enablePan===!1)return;this._handleTouchMoveDollyPan(t),this.update();break;case ft.TOUCH_DOLLY_ROTATE:if(this.enableZoom===!1&&this.enableRotate===!1)return;this._handleTouchMoveDollyRotate(t),this.update();break;default:this.state=ft.NONE}}function Fg(t){this.enabled!==!1&&t.preventDefault()}function Og(t){t.key==="Control"&&(this._controlActive=!0,this.domElement.getRootNode().addEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}function Bg(t){t.key==="Control"&&(this._controlActive=!1,this.domElement.getRootNode().removeEventListener("keyup",this._interceptControlUp,{passive:!0,capture:!0}))}var zg={plain:0,glass:1,lit:2,brick:3,stone:4,plaster:5,tile:6,metal:7,wood:8,grass:9,leaf:10,pool:11,pave:12,slate:13,concrete:14,solar:15,blind:16,curtain:17},io=new zn,Vg=new Gr(.5,0),Sf=new Map;function Hg(t,e){let n=t+"/"+e,i=Sf.get(n);return i||(i=new Hr(.5*t,.5,1,e),Sf.set(n,i)),i}function wf(t,e={}){let n=e.lod!=="far",i=!!e.open,s=!!e.mirrored,r=[],o=[],a=[],c=[],l=new Ke,u=new U,h=new jt,f=new Sn,d=new ot,g=new ot,x=new U,p=new U,m=new U(0,1,0),S=new U,w=(L,$,Q,W,ae)=>{let ge=g.clone();g.multiply(d.makeRotationY(W).setPosition(L,$,Q)),ae(),g.copy(ge)};function _(L,$,Q,W,ae=1){r.push((s?-u.x:u.x)/20,u.y/20,u.z/20),o.push(Math.round(l.r*ae*65535),Math.round(l.g*ae*65535),Math.round(l.b*ae*65535)),a.push(L,$,zg[Q],W)}function E(L,$,Q,W,ae,ge,we,xe,H="plain"){d.compose(x.set($,Q,W),h,p.set(ae,ge,we)).premultiply(g);let j=r.length/3,{position:he,uv:Le}=L.attributes,_e=d.elements[12]*.53+d.elements[13]*.71+d.elements[14]*.31;l.setHex(xe);for(let je=0;je<he.count;je++){u.fromBufferAttribute(he,je).applyMatrix4(d);let C=L===io&&je<8,it=L===io&&je>=8&&je<16,Fe=H==="leaf"?.69+.62*he.getY(je):!it&&ge>1.3&&L===io?.84+.3*he.getY(je):1;_(Le.getX(je)*(C?we:ae),Le.getY(je)*(it?we:ge),H,_e,Fe)}let We=L.index;for(let je=0;je<(We?.count??he.count);je++)c.push(j+(We?We.getX(je):je))}let T=(L,$,Q,W,ae,ge,we,xe,H=0,j=0,he=0)=>{h.setFromEuler(f.set(j,H,he,"YXZ")),E(io,L,$,Q,W,ae,ge,we,xe)},R=(L,$,Q,W,ae,ge,we,xe,H)=>{S.set(W-L,ae-$,ge-Q);let j=S.length();j<1e-6||(h.setFromUnitVectors(m,S.normalize()),E(io,(W+L)/2,(ae+$)/2,(ge+Q)/2,we,j,we,xe,H))},I=(L,$,Q,W,ae,ge,we,xe=W,H=12)=>{h.identity(),E(Hg(xe/W,n?H:Math.min(H,8)),L,$,Q,W,ae,W,ge,we)},M=(L,$,Q,W,ae,ge,we,xe="leaf")=>{h.setFromAxisAngle(m,L*13+Q),E(Vg,L,$,Q,W,ae,ge,we,xe)},y=(L,$,Q="plain")=>{let W=r.length/3,ae=new U(...L[0]),ge=new U(...L[1]).sub(ae).normalize(),we=new U(...L[L.length-1]).sub(ae);we.addScaledVector(ge,-we.dot(ge)).normalize(),l.setHex($);for(let xe of L)S.set(...xe).sub(ae),u.set(...xe).applyMatrix4(g),_(S.dot(ge),S.dot(we),Q,ae.x+ae.y*.71+ae.z*.31);for(let xe=2;xe<L.length;xe++)c.push(W,W+xe-1,W+xe)};if(t({near:n,open:i,mirrored:s,box:T,beam:R,at:w,ball:M,drum:I,face:y,roof:(L,$,Q,W,ae,ge,we,xe="tile",H=Math.min(W,ge)/2,j=0)=>{w(L,$,Q,j,()=>{let he=W/2,Le=ge/2,_e=Math.max(0,he-H),We=[-he,0,Le],je=[he,0,Le],C=[he,0,-Le],it=[-he,0,-Le],Fe=[-_e,ae,0],Pe=[_e,ae,0];if(y(_e?[We,je,Pe,Fe]:[We,je,Pe],we,xe),y([je,C,Pe],we,xe),y(_e?[C,it,Fe,Pe]:[C,it,Fe],we,xe),y([it,We,Fe],we,xe),y([it,C,je,We],we),n&&_e&&R(-_e,ae,0,_e,ae,0,.135,we,xe),n&&H>0)for(let[Me,gt]of[[We,Fe],[je,Pe],[C,Pe],[it,Fe]])R(...Me,...gt,.115,we,xe)})},win:(L,$,Q,W,ae,ge=3753549,we=6324378,xe=2)=>{if(T(L,$,Q+.046,W,ae,.1,we,"glass"),!n)return;let H=Math.min(.09,W*.08,ae*.08);for(let j of[-1,1])T(L,$+j*(ae-H)/2,Q+.108,W,H,.18,ge,"metal"),T(L+j*(W-H)/2,$,Q+.103,H,ae-H,.175,ge,"metal");for(let j=1;j<xe;j++)T(L+W*(j/xe-.5),$,Q+.111,H*.74,ae,.115,ge,"metal");T(L,$-ae/2-.039,Q+.137,W+.115,.085,.29,ge,"metal")},rail:(L,$,Q,W,ae=1.2,ge=4278609)=>{if(T(L,$+ae,Q,W,.085,.103,ge,"metal"),!n)return;let we=Math.max(2,Math.ceil(W/.48));T(L,$+.135,Q,W,.05,.06,ge,"metal");for(let xe=0;xe<=we;xe++){let H=xe%4===0||xe===we?.075:.041;T(L+W*(xe/we-.5),$+ae/2,Q,H,ae,H,ge,"metal")}},tree:(L,$,Q,W,ae=5800007)=>{if(T(L,$+W*.32,Q,W*.058,W*.64,W*.06,6835513,"wood"),M(L,$+W*.68,Q,W*.54,W*.66,W*.56,ae),!!n)for(let ge=0;ge<6;ge++){let we=ge*2.4+L+Q,xe=L+Math.sin(we)*W*.19,H=Q+Math.cos(we)*W*.19,j=$+(.52+.06*ge)*W;ge<3&&R(L,$+W*.27,Q,xe,j,H,W*.034,5850161,"wood");let he=l.setHex(ae).multiplyScalar(.69+.115*ge).getHex();M(xe,j,H,.36*W,.35*W,.33*W,he),ge%2===0&&M(xe+Math.sin(we)*W*.114,j+W*.035,H+Math.cos(we)*W*.105,.25*W,.31*W,.25*W,ae)}},hvac:(L,$,Q,W=1)=>{if(T(L,$+.58*W,Q,2.4*W,1.05*W,1.85*W,11383989,"metal"),!!n){T(L,$+.105*W,Q,2.51*W,.21*W,1.96*W,4804954),T(L,$+.63*W,Q+.94*W,1.95*W,.55*W,.06*W,4411484,"blind");for(let ae of[-.56,.56]){I(L+ae*W,$+1.14*W,Q,.96*W,.09*W,2504514,"metal");for(let ge=0;ge<4;ge++)T(L+ae*W,$+1.2*W,Q,.91*W,.04*W,.042*W,8754075,"metal",Math.PI*ge/4)}}}}),s)for(let L=0;L<c.length;L+=3)[c[L],c[L+1]]=[c[L+1],c[L]];let X=new Dn;X.setIndex(c),X.setAttribute("position",new Pt(r,3)),X.setAttribute("color",new is(o,3,!0)),X.setAttribute("surface",new Pt(a,4)),X.computeVertexNormals();let te=X.getAttribute("normal");return X.setAttribute("normal",new Ur(Int8Array.from(te.array,L=>Math.round(127*L)),3,!0)),X.computeBoundingBox(),X.computeBoundingSphere(),X}function rc(t={value:0},e=!1){let n=new wn({vertexColors:!0,roughness:.82});return n.name=e?"IsoCity distant":"IsoCity architectural",n.customProgramCacheKey=()=>"isocity-realistic-1-"+Number(e),n.onBeforeCompile=i=>{i.uniforms.uDusk=t,i.vertexShader=`
      attribute vec4 surface;
      #ifdef USE_INSTANCING
        attribute float electric;
      #endif
      varying vec4 vSkin;
      varying vec3 vLot;
      varying vec3 vPlan;
    `+i.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vSkin = surface;
      vPlan = position*20.;
      vLot = vec3(position.y,1.,0.);
      #ifdef USE_INSTANCING
        vLot.y = electric;
        vLot.z = dot(instanceMatrix[3].xz, vec2(.37,.27));
      #endif
    `),i.fragmentShader=`
      uniform float uDusk;
      varying vec4 vSkin;
      varying vec3 vLot;
      varying vec3 vPlan;
      float fleck(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
        a += dot(a,a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float joint(vec2 q,float s) {
        vec2 d = .5-abs(fract(q)-.5);
        vec2 aa = clamp(fwidth(q),.001,.25);
        vec2 shade = smoothstep(vec2(s)-aa*.5,vec2(s)+aa*.5,d);
        return 1.-min(shade.x,shade.y);
      }
    `+i.fragmentShader.replace("#include <emissivemap_fragment>",`
      #include <emissivemap_fragment>
      int skin = int(vSkin.z+.5);
      vec2 st = vSkin.xy;
      float night = clamp(uDusk,0.,1.);
      float power = night*vLot.y;
      float px = max(fwidth(st.x),fwidth(st.y));
      float fine = 1. - smoothstep(.064,.27,px);
      vec3 paint = diffuseColor.rgb;
      if (skin == 1 || skin == 17 || skin == 15 || skin == 11) {
        vec3 eyeDir = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
        float fresnel = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 sky = mix(vec3(.71,.81,.85),vec3(.17,.37,.61),smoothstep(.0,.68,ray.y));
        float bearing = (ray.x+ray.z)*6.+dot(vPlan.xz,vec2(.31,-.23));
        float skyline = .18*fleck(vec2(floor(bearing),55.));
        float parallax = ray.y + .018*vPlan.y;
        sky *= .21+.79*smoothstep(skyline-.028,skyline+.028,parallax);
        sky = mix(sky,vec3(.18,.37,.56),.55*smoothstep(-.4,.51,parallax));
        sky += .085*smoothstep(.15,.95,sin(bearing*1.7+parallax*6.))*vec3(.7,.82,.95);
        float glint = smoothstep(.982,.999,dot(ray,normalize(vec3(-.6,.72,.36))));
        totalEmissiveRadiance += (sky*(.19+.44*fresnel)+.38*glint)*(1.-.84*night);
        metalnessFactor = .19;
        roughnessFactor = .25;
        if (skin == 1 || skin == 17) {
          vec2 moduleUV = st / vec2(2.4,3.35);
          vec2 pane = floor(moduleUV);
          if (skin == 1) pane = floor(st / vec2(3.55,3.98));
          float suite = fleck(pane+vec2(floor(vSkin.w*13.+vLot.z),12.));
          float blind = step(.58 + .28*suite,fract(st.y/3.8));
          float shade = .35+.65*suite + .16*blind;
          vec2 inner=fract(moduleUV+vec2(ray.x*.25,ray.y*.14));
          float interior=mix(.63,1.,smoothstep(.028,.115,inner.y));
          interior*=1.-.24*step(.81,inner.x);
          float warmth=step(.766,suite);
          totalEmissiveRadiance*= .64+.36*interior;
          totalEmissiveRadiance+=vec3(.27,.16,.06)*warmth*interior*(.4+.6*power);
          float blinds = .9+.1*cos(st.y*36.);
          float curtain = .85+.15*sin(st.x*14.+suite);
          float lamp = step(.57,suite);
          if (skin == 17) {
            float bar = joint(moduleUV,.024);
            lamp *= (1.-bar) * (.58+.42*step(.14,inner.y));
            paint *= 1.-.56*bar;
          }
          paint *= shade * interior * mix(1.,mix(curtain,blinds,blind),fine);
          totalEmissiveRadiance += power*lamp*mix(vec3(1.,.51,.19),vec3(.9,.86,.67),smoothstep(.8,1.,suite))
              *(.24+.32*suite)*(.35+.65*curtain)*interior*(1.-.46*blind);
        } else if (skin == 11) {
          float caustic = sin(st.x*3.+sin(st.y*4.))+cos(st.y*6.+sin(st.x*3.));
          paint *= 1.+.18*caustic;
          totalEmissiveRadiance += paint*power*.53;
        } else {
          paint *= .84+.7*joint(st*vec2(1.7,2.4),.022)*fine;
        }
      } else if (skin == 2) {
        totalEmissiveRadiance += (paint+vec3(.025,.013,.004))*(.12+power*2.15);
      } else if (skin == 7) {
        metalnessFactor = .42;
        roughnessFactor = .38;
        paint *= 1.08;
      }
      ${e?"":Gg}
      diffuseColor.rgb = paint * (.78+.22*smoothstep(.0,.09,vLot.x));
    `)},n}var Gg=`
  if (skin >= 3 && skin <= 16 && skin != 11 && skin != 15) {
    float grain = fleck(floor(st*30.))-.5;
    float mottling = fleck(floor(st*4.))-.5;
    if (skin == 3 || skin == 4 || skin == 12) {
      bool clay = skin == 3;
      vec2 q = st / (clay ? vec2(.43,.18) : skin==4 ? vec2(1.35,.67) : vec2(.87,.86));
      q.x += (skin==12 ? 0. : .5)*mod(floor(q.y),2.);
      float gap = joint(q,clay ? .044 : .015);
      paint *= 1.+fine*(.17*grain+.05*mottling+(.24*fleck(floor(q))-.12));
      paint = mix(paint, clay ? vec3(.49,.39,.33) : paint*.41, gap*fine*.67);
    } else if (skin == 6 || skin == 13) {
      vec2 q = st/vec2(.36,.43);
      q.x += skin == 6 ? 0. : .5*mod(floor(q.y),2.);
      float rib = skin == 6 ? .15*cos(6.283*q.x) : .03*grain;
      paint *= 1.+fine*(rib+.17*fleck(floor(q))-.1-.44*joint(q,.036));
    } else if (skin == 8) {
      float line = sin(st.y*48.+3.*sin(st.x*1.7+st.y*4.));
      paint *= 1.+fine*(.09*line+.15*grain-.27*joint(st*vec2(.26,3.5),.016));
    } else if (skin == 16) {
      paint *= 1.+fine*(.37*cos(st.y*42.));
    } else if (skin == 10 || skin == 9) {
      float flecks = fleck(floor(vPlan.xz*4.8 + vPlan.y*4.4));
      float ripple = fleck(floor(vPlan.zy*2.7 + vPlan.x*2.6));
      paint *= .8 + .35*ripple + (.26*grain+.16*mottling+.46*(flecks-.5))*max(.27,fine);
    } else {
      paint *= 1.+fine*(.1*grain+.04*mottling);
      if (skin == 14) paint *= 1.-.16*fine*joint(st/2.5,.008);
    }
  }`;var an=[-1,1],Un=Math.PI/2;function ac(t,e,n,i,s=!1){let r=s?9.52:5.6,o=s?8.5:5;if(!t.open&&(t.box(0,2.1,0,r*2,4.2,o*2,e,n),t.box(0,1.69,o+.08,2.49,2.96,.18,i,"wood"),t.near)){t.box(0,2.4,o+.19,1.89,1.12,.09,5334908,"glass"),t.box(.87,1.44,o+.32,.09,.42,.17,11573097,"metal");for(let a of an)t.box(a*.53,1.04,o+.2,.83,1.01,.09,i,"wood")}for(let a of an)t.box(a*1.36,1.74,o+.12,.21,3.16,.29,i,"wood"),t.near&&(t.box(a*1.71,2.58,o+.19,.23,.62,.29,3621968,"metal"),t.box(a*1.71,2.56,o+.31,.18,.43,.14,16768931,"lit"));t.box(0,3.33,o+.17,3.11,.26,.37,i,"wood")}function xs(t,e,n,i,s,r){if(t.box(e,n+.18,i,s,.36,.69,10851709,"stone"),t.box(e,n+.35,i,s-.15,.12,.57,6979913,"leaf"),!t.near)return;let o=Math.round(s/.36);for(let a=0;a<o;a++){let c=e+s*((a+.5)/o-.5);t.ball(c,n+.48,i+Math.sin(a)*.13,.58,.54,.58,a%2?5600824:7376194),t.ball(c,n+.71+.1*Math.sin(a),i+.19,.22,.25,.23,a%3?r:15718057)}}function oc(t,e,n,i){if(t.ball(e,.12+i*.37,n,i*1.36,i,i*1.24,5600824),!!t.near)for(let s of an)t.ball(e+s*i*.51,.12+i*.39,n+i*.21,i*.91,i*.84,i*.9,s>0?7046721:7969360)}function Ef(t,e,n,i,s){if(t.box(e,1.84,n,i,3.31,.14,3621968,"metal"),t.box(e,1.79,n+.09,i-.29,3.15,.11,s,"blind"),!!t.near){for(let r=0;r<6;r++)t.box(e,.32+r*.53,n+.15,i-.28,.054,.05,3621968,"metal");for(let r of an)t.box(e+r*i*.23,2.72,n+.17,i*.33,.29,.1,5334908,"glass");t.box(e,3.56,n+.17,i*.32,.12,.19,16768152,"lit")}}function oh(t,e,n,i,s,r,o,a,c,l=!1){let u=Math.atan2(o,s),h=Math.hypot(s,o),f=n+Math.abs(o)/2,d=g=>f+o*g/s;for(let g of an){let x=-g*s/2,p=-x,m=[[e+x,n-.12,i+g*r/2],[e+p,n-.12,i+g*r/2],[e+p,d(p),i+g*r/2],[e+x,d(x),i+g*r/2]];t.face(m,a,"plaster"),t.box(e,f+.04,i+g*(r/2+.43),h+1.07,.29,.15,3621968,"metal",0,0,u),d(p)>n&&t.box(e+p,f,i,.12,Math.abs(o),r,a,"plaster")}if(t.box(e,f+.23,i,h+1.14,.28,r+1.03,c,"metal",0,0,u),t.near){let g=Math.ceil(r/.79);for(let x=0;x<=g;x++)t.box(e,f+.39,i+(x/g-.5)*(r+.81),h+1.11,.078,.055,Tf,"metal",0,0,u)}if(l)for(let g of an){let x=g*s*.236;t.box(e+x,d(x)+.57,i,h*.43,.16,r-.39,3621968,"metal",0,0,u);let p=t.near?6:1,m=(r-.61)/p;for(let S=0;S<p;S++)t.box(e+x,d(x)+.71,i+m*(S-(p-1)/2),h*.41,.15,m-.072,3167876,"solar",0,0,u);if(t.near)for(let S of an){let w=x+S*s*.21;t.box(e+w,d(w)+.71,i,.064,.14,r-.42,12371404,"metal")}}}var Tf=6779001;function Wg(t){if(t.box(0,.051,0,19.83,.102,19.83,8562011,"grass"),t.box(0,.128,-.51,15.18,.11,12.57,14209479,"pave"),t.box(2.78,.172,7.12,8.92,.09,5.54,12827051,"pave"),ac(t,15592679,"plaster",8738880),t.box(-2.01,6.29,-1.14,7.18,4.18,12.28,15987177,"plaster"),t.box(-2.03,2.12,-6.13,7.14,4.23,2.27,15328731,"plaster"),t.box(4.81,2.09,-.12,5.36,4.18,12.65,11893586,"brick"),t.box(4.75,4.28,-.17,5.74,.26,13.05,6444104,"metal"),t.box(4.75,4.43,-.17,5.38,.11,12.71,14468780,"pave"),oh(t,-2.01,8.38,-1.14,7.18,12.28,-1.86,15789539,6972769,!0),Ef(t,4.82,6.21,4.62,7955543),t.win(-3.79,2.22,5.01,2.11,2.97,3621968,5334908),t.win(-3.79,6.44,5.01,2,1.77,3621968,5334908),t.at(0,0,0,-Un,()=>{for(let e of[-4.82,.18,3.22])t.win(e,2.19,5.61,2.17,2.57,3621968,5334908),t.win(e,6.48,5.61,2.17,1.77,3621968,5334908)}),t.at(0,0,0,Un,()=>{for(let e of[-2.64,2.28])t.win(e,2.6,7.49,3.41,1.13,3621968,5334908),t.win(e,6.38,1.58,2.56,e>0?3.59:1.84,3621968,5334908)}),t.at(0,0,0,Math.PI,()=>{t.win(-4.81,2.32,6.445,3.28,1.21,3621968,5334908);for(let e of[2.41,6.54])t.win(2.09,e,7.28,4.17,2.31,3621968,5334908,3)}),t.tree(-7.31,.12,4.88,5.13),oc(t,7.97,-7.24,1.72),oc(t,-4.46,8.22,1.19),!!t.near){for(let e of an)t.rail(4.73,4.51,-.18+e*6.31,5.31,1.18,3621968);t.at(7.39,0,-.18,Un,()=>{t.rail(0,4.51,0,12.61,1.18,3621968),xs(t,3.86,4.49,-.64,3.26,13690291),xs(t,-3.86,4.49,-.64,2.86,16104823)}),t.box(4.53,4.68,-.94,1.61,.38,2.74,8738880,"wood"),t.box(4.53,4.96,-.94,1.62,.19,2.69,15263961),t.box(4.53,5.31,-2.36,1.58,.23,1.29,7121861,"plain",0,.59),t.box(-2.04,4.13,5.72,7.51,.24,1.71,3621968,"metal"),t.box(-1.64,4,6.37,5.47,.09,.14,16767627,"lit");for(let e=0;e<7;e++)t.box(-2.51-.23*e,2.07,6.38,.11,3.88,.22,8738880,"wood")}}function Xg(t){t.box(0,.061,0,19.78,.122,19.78,7509327,"grass"),t.box(0,.151,0,11.74,.16,10.71,9930099,"stone"),ac(t,8424859,"wood",15789539),t.box(0,4.57,0,11.21,.74,10,8424859,"wood"),t.roof(0,4.93,0,11.76,4.62,12.92,4344405,"slate",0,Un);for(let n of an)t.at(0,0,0,n<0?Math.PI:0,()=>{t.face([[-6.41,4.92,5.92],[6.41,4.92,5.92],[0,9.51,5.92]],8424859,"wood"),t.win(0,6.53,5.93,1.79,1.78,15789539,5334908,2);for(let i of an)t.beam(0,9.63,5.99,i*6.47,4.94,5.99,.27,15789539,"wood"),t.box(i*5.56,2.54,5.04,.23,4.81,.25,15789539,"wood")}),t.box(6.39*n,4.96,0,.22,.21,12.08,15789539,"wood"),t.box(5.79*n,2.55,-4.91,.13,4.72,.17,Tf,"metal");for(let n=0;n<4;n++)t.at(0,0,0,n*Un,()=>{let i=n%2?5.61:5.01;for(let s of an){let r=s*(n===0?3.36:2.63);if(t.win(r,2.51,i,2.13,2.47,15789539,4412002,2),!!t.near){for(let o of an)t.box(r,2.51+o*.41,i+.17,2.04,.083,.11,15789539);xs(t,r,.85,i+.46,2.41,n===0?16103512:15131091)}}});if(t.box(-3.87,7.36,-1.14,1.63,4.82,1.71,11772815,"brick"),t.box(-3.87,9.86,-1.14,1.88,.27,1.95,10390907,"stone"),t.box(-3.87,10.02,-1.14,1.22,.12,1.27,2566186),t.box(0,.19,7.64,3.26,.15,4.33,11903632,"pave"),t.box(0,.22,6.02,3.86,.12,1.98,13153441,"stone"),!!t.near){xs(t,-3.76,.13,7.82,2.23,15786943);for(let n of[3.02,5.37])t.box(n,.48,7.63,.14,.71,.91,3621968,"metal"),t.box(n,1.04,7.24,.12,1.28,.13,3621968,"metal");for(let n=0;n<4;n++)t.box(4.21,.87,7.33+.23*n,2.93,.12,.2,8738880,"wood");t.box(4.21,1.38,7.22,2.93,.49,.14,8738880,"wood"),t.box(6.47,1.08,6.13,.21,1.99,.23,8738880,"wood"),t.box(6.47,2.17,6.13,.73,.66,1.02,15789539,"metal"),t.box(6.47,2.13,6.67,.57,.41,.09,4739419,"metal"),t.box(6.92,2.36,6.04,.11,.57,.19,11684661);for(let n of an)for(let i=0;i<9;i++){let s=n*(7.19+.56*Math.cos(i)),r=i*1.54-7.28;t.ball(s,.29,r,.67,.52,.66,5600824),t.ball(s+.19,.48,r,.29,.26,.24,i%3?16770740:16181471)}}}function qg(t){t.box(0,.051,0,19.88,.102,19.83,8757850,"grass"),t.box(0,.16,7.31,2.58,.13,4.92,13352099,"pave"),t.box(7.54,.16,6.46,4.41,.15,6.76,13352099,"pave"),ac(t,15194555,"wood",8738880),t.box(0,6.03,0,11.2,3.66,10,15194555,"wood"),t.roof(0,7.86,0,12.21,3.64,10.83,9529417,"tile",1.37),t.roof(0,7.89,-.54,11.82,3.78,7.48,9529417,"tile",0,Un),t.box(0,5.94,5.37,6.43,3.82,.79,15194555,"wood"),t.roof(0,7.86,4.02,4.41,2.39,7.18,8805445,"tile",0,Un),t.face([[-3.55,7.86,6.27],[3.55,7.86,6.27],[0,10.2,6.27]],15194555,"wood"),t.box(0,8.61,6.31,1.19,.62,.12,10457209,"blind"),t.box(0,4.04,6.08,11.82,.23,2.56,9529417,"tile",0,.29),t.box(0,.23,5.98,11.42,.11,2.41,12954769,"wood"),t.box(7.56,1.99,-.79,3.91,3.98,9.16,15194555,"wood"),t.roof(7.48,3.98,-.79,10.04,2.36,4.71,9529417,"tile",0,Un),t.face([[5.16,3.98,4.28],[9.81,3.98,4.28],[7.48,6.31,4.28]],15194555,"wood"),Ef(t,7.56,3.81,3.69,15789539);for(let i of an){for(let s of[1.71,5.47])t.box(i*s,1.98,6.99,.21,3.49,.21,15789539,"wood");t.win(i*3.56,2.37,5.02,2.36,1.89,15789539,5334908,2),t.win(i*1.47,6.31,5.77,2.42,1.86,15789539,5334908,3),t.win(i*4.43,6.25,5.01,1.53,1.68,15789539,5334908),t.at(0,0,0,Math.PI,()=>{for(let s of[2.4,6.35])t.win(i*2.88,s,5,2.65,2.18,15789539,5334908,3)}),t.at(0,0,0,Un*i,()=>{for(let s of[-2.64,1.77])t.win(s,2.39,i>0?9.52:5.61,1.91,1.77,15789539,5334908),t.win(s,6.73,5.61,2.24,1.64,15789539,5334908)}),t.near&&(t.rail(i*3.59,.29,6.97,3.79,1.07,15789539),xs(t,i*3.38,.11,7.73,3.61,13268563),t.beam(3.59*i,7.86,6.34,0,10.25,6.34,.18,15789539,"wood"),t.beam(7.48+2.35*i,3.98,4.36,7.48,6.34,4.36,.14,15789539,"wood"))}t.tree(-7.73,.13,3.69,5.1),t.tree(6.26,.12,-7.76,4.76);for(let i=0;i<5;i++)oc(t,-7.69,7.86-i*3.51,1.53)}function Yg(t){t.box(0,.061,-2.57,39.73,.122,34.78,9020503,"grass"),t.box(0,.14,-2.71,33.02,.13,26.93,14012351,"pave"),t.box(3.19,.212,9.54,23.79,.09,8.31,11302996,"wood"),ac(t,15328732,"plaster",8738880,!0),t.box(-11.11,2.17,-1.72,3.19,4.34,20.48,11698785,"brick"),t.box(-3.39,2.17,-10.21,12.27,4.34,3.44,11698785,"brick"),t.box(11.44,2.17,-2.06,3.84,4.34,18.32,15328732,"plaster"),t.box(6.11,2.17,-9.34,6.78,4.34,1.65,15328732,"plaster"),t.box(0,4.39,-1.43,27.42,.41,20.78,15328732,"concrete"),t.box(-7.36,6.84,-1.79,12.56,4.66,20.96,11698785,"brick"),t.box(4.27,6.61,-2.98,10.69,4.26,15.58,15328732,"plaster"),oh(t,-7.36,9.17,-1.79,12.56,20.96,2.95,11698785,7566970),oh(t,4.27,8.74,-2.98,10.69,15.58,-2.29,15328732,6843250);for(let i of[2.39,6.74]){let s=i>4;t.win(-6.34,i,s?8.69:8.5,6.32,3.54,3621968,5334908,3),t.win(5.71,i,s?4.81:8.5,6.82,s?2.25:3.47,3621968,5334908,3),t.at(0,0,0,-Un,()=>{for(let r of[-7.91,-.81,5.14])t.win(r,i,s?13.64:12.705,4.68,3.29,3621968,5334908,2)}),t.at(0,0,0,Un,()=>{for(let r of[-.31,6.74])t.win(r,i,s?9.615:13.36,5.41,3.47,3621968,5334908,3)}),t.at(0,0,0,Math.PI,()=>{t.win(6.68,i,s?12.27:11.93,7.32,2.97,3621968,5334908,3),t.win(-5.84,i,s?10.77:10.165,5.25,2.56,3621968,5334908,3)})}t.box(6.49,4.63,6.77,13.69,.14,3.68,12158305,"wood"),t.box(11.52,4.63,-2.64,3.81,.14,14.97,12158305,"wood");for(let i=0;i<6;i++)oc(t,-14.27+i*1.72,11.96,1.87);for(let i=0;i<5;i++)t.box(0,.199,10.84+i*.91,3.15,.12,.68,14011841,"pave");for(let i of an)t.tree(i*16.83,.11,-13.02,6.19);if(t.near){t.rail(6.73,4.72,8.58,13.31,1.23,3621968),t.at(13.47,0,-.82,Un,()=>{t.rail(0,4.69,0,18.63,1.26,3621968);for(let i of[-5.62,.36,6.21])xs(t,i,4.71,-.67,4.78,15255154)}),t.box(6.46,.71,9.99,5.52,.87,1.66,8738880,"wood"),t.box(6.46,1.38,9.31,5.55,1.26,.51,15789539);for(let i=0;i<3;i++)t.box(4.69+i*1.77,1.18,10.06,1.69,.25,1.24,15789539);t.box(6.44,.53,12.39,2.57,.51,1.44,8738880,"wood"),t.box(6.44,.84,12.39,2.78,.15,1.62,15328732,"stone");for(let i of[3.22,10.74])t.box(i,.57,11.89,1.63,.62,1.73,11828316,"wood"),t.box(i,.91,11.89,1.67,.23,1.77,15328732),t.box(i,1.52,11.16,1.67,1.44,.24,15328732,"plain",0,-.39);t.at(0,0,0,Math.PI,()=>{t.box(-6.07,3.94,10.81,8.13,.21,1.27,7692618,"wood"),xs(t,-5.76,.23,10.77,5.57,14532713)}),t.hvac(11.46,4.71,-8.13,.86)}}var so={"extra:solar_house":Wg,"extra:slate_cottage":Xg,"extra:terrace_villa":Yg,"normal:house_medium":qg};var kt=[-1,1],An=Math.PI,ro=An/2;function cc(t,e,n,i){if(t.box(0,.068,0,39.68,.136,39.68,i?7901517:7631992,i?"grass":"concrete"),t.box(e,.203,(n+19.81)/2,4.53,.154,19.81-n,14275523,"pave"),t.near)for(let s of kt)t.box(e+2.36*s,.236,(n+19.81)/2,.19,.093,19.81-n,15313476,"metal"),t.box(e+2.44*s,1.03,n+1.91,.21,1.86,.21,5399410,"metal"),t.box(e+2.44*s,2.03,n+1.91,.26,.29,.26,16762727,"lit")}function lc(t,e,n,i,s,r,o,a){let{box:c,at:l,near:u}=t,h=n-s/2,f=(i-2.4)/2;c(e,.204,h,i,.151,s,14275523,"pave"),c(e,r/2,n-s+.17,i,r,.34,o,a),c(e,(r+3.64)/2,n-.16,i,r-3.64,.32,o,a),c(e,r+.16,h,i+.45,.32,s+.45,5399410,"metal"),t.open||(c(e,1.96,n,2.4,3.36,.18,4481397,"glass"),u&&(c(e,1.96,n+.12,.09,3.36,.17,12174024,"metal"),c(e,.61,n+.12,2.4,.65,.16,5399410,"metal"),c(e+.32,1.77,n+.23,.11,.61,.16,15313476,"metal")));for(let d of kt)c(e+d*(i/2-.17),r/2,h,.34,r,s-.64,o,a),c(e+d*(1.2+f/2),1.96,n-.16,f,3.36,.32,o,a),c(e+d*1.31,1.96,n+.12,.22,3.36,.34,5399410,"metal"),i>7&&t.win(e+d*(1.35+f/2),2.46,n,f*.64,1.97,5399410),l(e+d*i/2,0,h,d*An/2,()=>t.win(0,2.63,0,s*.62,1.96,5399410,4414316,3));c(e,3.85,n+.51,3.44,.34,1.53,5399410,"metal"),u&&(c(e,3.69,n+.81,2.05,.11,.52,16767892,"lit"),c(e,r+.39,h,i-.46,.18,s-.46,7763317,"concrete"),c(e,r-.16,h,.71,.16,s*.65,14275523,"lit"),t.hvac(e+.57,r+.48,h-.44,.88))}function xi(t,e,n,i,s,r,o){let a=t.near?20:8,c=(l,u)=>[e+s*Math.cos(l*2*An/a),n+s*Math.sin(l*2*An/a),i+r*u*.5];for(let l=0;l<a;l++)t.face([c(l,-1),c(l+1,-1),c(l+1,1),c(l,1)],o,"metal");for(let l of kt)t.face(Array.from({length:a},(u,h)=>c(l*h,l)),o,"metal")}function ah(t,e,n,i,s,r,o){let{drum:a,near:c}=t;if(a(e,i+s/2,n,r*2,s,11117986,"concrete",r*1.43,18),a(e,i+s+.03,n,r*1.49,.22,12174024,"metal",r*1.49,18),a(e,i+s+.165,n,r*1.18,.08,3356738,"metal",r*1.18,18),!!c){for(let l=0;l<5;l++){let u=i+s*(.12+l*.196);a(e,u,n,r*(2.03-.11*l),.17,5399410,"metal",r*(2.03-.11*l),18),o&&l>=3&&a(e,u+.43,n,r*(2.02-.11*l),.83,13321269,"metal",r*(2-.11*l),18)}for(let l of kt)t.ball(e+l*r*.69,i+s+.29,n,.29,.34,.29,16732482,"lit")}}function Zg(t){let{box:e,at:n,beam:i,near:s}=t;cc(t,-9,15,!0),e(0,.176,0,31.72,.083,31.87,9539984,"concrete"),lc(t,-9,15,8.88,6.42,4.74,11367772,"brick");for(let[o,a]of[[-8.61,-8.13],[8.61,-8.13],[8.61,8.36]])n(o,0,a,0,()=>{e(0,.31,0,13.43,.18,13.27,12630443,"pave"),e(0,1.68,0,7.36,2.59,3.92,5399410,"metal"),e(0,3.08,0,7.85,.29,4.23,12174024,"metal");for(let c of kt){e(0,1.69,2*c,6.84,2.34,.53,3356738,"blind"),e(0,6.11,c*3.47,11.06,.22,.21,5399410,"metal");for(let l of kt)e(l*5.31,3.21,c*3.47,.19,5.88,.21,5399410,"metal");if(!s){for(let l=-1;l<=1;l++)e(l*2.43,4.32,c*1.33,.56,2.38,.54,7816505,"metal");continue}for(let l=-7;l<=7;l++)e(l*.439,1.67,c*2.26,.116,2.34,.57,5399410,"metal");for(let l=-1;l<=1;l++){let u=l*2.43;e(u,4.29,c*1.33,.29,2.31,.29,3356738,"metal");for(let h=0;h<4;h++)e(u,3.43+h*.48,c*1.33,.59,.19,.59,8938324,"metal");i(u,5.33,c*1.33,u,6.18,c*3.47,.073,3356738,"metal"),e(u,6.29,c*3.47,.41,.38,.43,8955032,"glass")}}if(s)for(let c of kt)n(0,0,c*6.16,0,()=>{for(let l=-3;l<=3;l++)e(l*2.08,1.41,0,.13,2.06,.15,5399410,"metal");for(let l of[.77,1.62,2.28])e(0,l,0,12.58,.075,.09,5399410,"metal")})});for(let o of[-14,0,14])n(o,0,-17.06,0,()=>{for(let a of kt)if(i(a*1.42,.14,0,a*.14,11.67,0,.21,5399410,"metal"),s)for(let c=0;c<5;c++)i(a*(1.42-.24*c),c*2.16+.14,0,-a*(1.18-.24*c),c*2.16+2.3,0,.129,12174024,"metal");for(let a of[7.21,9.42])if(e(0,a,0,.21,.23,4.53,12174024,"metal"),s)for(let c of kt)i(0,a-1.11,0,0,a,c*2.14,.11,5399410,"metal"),e(0,a-.48,c*2.04,.26,1.07,.26,7508872,"metal")});if(!s){for(let o of[-19.1,-15.02])e(0,9.42,o,28.42,.09,.09,5399410,"metal");return}let r=o=>Math.pow((o-3)/3,2)*.98;for(let o of[-14,0])for(let a of[7.21,9.42])for(let c of[-19.1,-15.02])for(let l=0;l<6;l++)i(o+l*14/6,a-1.91+r(l),c,o+(l+1)*14/6,a-1.91+r(l+1),c,.072,3356738)}function Kg(t){let{box:e,at:n,drum:i,near:s}=t;cc(t,-3,14,!1),e(-2,.17,-1,31.64,.07,30.34,12564650,"pave"),lc(t,-3,14,13.67,9.39,7.19,7947317,"brick"),e(-3,7.67,9.27,14.23,.38,9.76,4406592,"metal"),e(-1,8.76,-4.41,15.46,17.38,15.28,7882812,"brick"),e(-1,17.53,-4.41,15.98,.33,15.86,3356738,"metal"),e(10.21,5.37,-4.08,7.36,10.62,21.04,7685427,"brick"),e(10.21,10.78,-4.08,7.76,.29,21.57,4999237,"metal");for(let r of[-6.91,1.39])ah(t,-12.13,r,.16,25.9,1.67,!1);ah(t,11.43,-10.71,10.89,12.37,1.26,!0);for(let r of kt){n(-1,0,r>0?3.23:-12.05,r>0?0:An,()=>{for(let c=-1;c<=1;c++){let l=4.48*c;e(l,10.46,.11,3.17,11.83,.24,5781293,"brick"),t.win(l,11.61,.26,2.39,8.48,5399410,3423561,3),s&&(e(l,11.57,.44,2.42,.16,.13,12174024,"metal"),e(l+1.74,8.67,.33,.79,17.23,.78,11373936,"stone"),e(l,16.01,.36,2.77,.41,.61,14275523,"stone"))}});let o=r>0?16.27:-14.83,a=r>0?-9.12:9.78;if(i(o,2.67,a,4.39,5.06,12174024,"metal"),i(o,5.51,a,4.47,.71,14275523,"metal",2.93),s){for(let c of[.59,2.66,5.12])i(o,c,a,4.48,.21,5399410,"metal");if(t.hvac(-1+r*3.36,17.71,-4.08,1.91),t.hvac(-1+r*3.36,17.71,-9.09,1.32),r>0)for(let c of[3.23,-4.12,-12.09])n(13.89,0,c,ro,()=>t.win(0,5.48,0,3.29,6.53,5399410,4739419,3))}}for(let r of[8.14,12.86]){xi(t,r,2.04,12.69,1.71,8.76,4078144);for(let o of[9.44,15.71])e(r,.61,o,3.97,.91,1.08,9735042,"concrete"),s&&xi(t,r,2.04,o,1.81,.18,12174024);s&&xi(t,r,2.04,17.17,.54,.27,3356738)}if(s){for(let r of[-6.91,1.39])t.beam(-12.13,4.03,r,-8.19,4.03,r,1.23,12174024,"metal"),t.beam(-12.13,4.03,r,-12.13,7.01,r,.9,5399410,"metal");for(let r of kt)n(-8.74,0,-4.41,-ro,()=>t.win(3.21*r,10.43,0,4.83,6.41,5399410,4215398,4)),e(10.21+1.79*r,6.31,6.57,2.74,4.89,.36,5399410,"blind");for(let r=0;r<8;r++)e(1.11+r*1.72,.21,18.19,.54,.07,1.04,r%2?15313476:3356738,"metal",.42);for(let r of[-7.36,-1.19,4.83])t.beam(r,8.31,3.41,r,15.61,3.41,.4,12174024,"metal"),t.beam(r,8.31,3.41,r,8.31,5.78,.41,12174024,"metal");t.rail(-1,17.67,3.02,14.97,1.23,12174024);for(let r of kt)n(-1+7.61*r,0,-4.47,ro,()=>t.rail(0,17.71,0,15.13,1.16,12174024))}}function Jg(t){let{box:e,at:n,near:i}=t;cc(t,14,13,!1),lc(t,14,13,6.57,7.94,4.97,10855066,"concrete");for(let s of[-10.46,5.81])n(s,0,0,0,()=>{e(0,.182,-.61,14.43,.081,34.49,12170149,"pave"),e(0,6.71,-8.61,12.61,13.13,12.91,8818840,"concrete"),e(0,13.41,-8.61,13.08,.41,13.29,14275523,"metal"),e(0,1.06,6.39,9.58,1.58,18.39,5399410,"concrete"),xi(t,0,5.72,6.14,4.7,17.39,8689575),xi(t,0,5.72,14.64,4.89,1.14,12174024),xi(t,0,5.72,15.39,3.93,.69,5399410),xi(t,0,5.72,15.84,2.64,.41,3356738);for(let r of kt){if(ah(t,r*3.38,-11.89,13.61,10.68,1.21,!0),!i){e(r*6.31,8.71,-8.61,.14,4.83,9.44,5399410,"glass");continue}n(r*6.31,0,-8.61,r*ro,()=>{t.win(0,8.71,.01,9.46,4.84,5399410,4542808,6),e(0,3.24,.15,6.37,3.64,.31,5399410,"blind")}),t.hvac(r*2.93,13.61,-5.27,1.28);for(let o of[-1.77,3.22,8.21,13.67])r<0&&xi(t,0,5.72,o,4.79,.19,5399410),e(r*4.25,2.16,o,.41,3.94,.76,12174024,"metal");t.beam(r*5.16,4.41,-3.01,r*5.16,4.41,11.78,.44,12174024,"metal"),t.beam(r*5.16,4.41,11.78,r*5.16,.33,11.78,.44,12174024,"metal")}if(i){xi(t,0,5.72,16.14,.91,.41,12174024);for(let r=0;r<12;r++)e(1.73*Math.sin(r*An/6),5.72+1.73*Math.cos(r*An/6),16.17,.34,1.63,.19,5399410,"metal",0,0,-r*An/6);n(0,0,-15.08,An,()=>t.win(0,9.68,0,9.21,4.11,5399410,4350327,7)),t.rail(0,13.61,-2.46,11.82,1.12,5399410)}})}function jg(t){let{box:e,drum:n,near:i,at:s,face:r}=t;cc(t,0,16,!0),n(0,.185,0,35.63,.097,11120040,"pave",35.63,32),n(0,2.01,0,23.91,3.58,5399410,"metal",21.46,28),n(0,8.61,0,17.23,11.22,6984102,"curtain",15.16,32),n(0,14.11,0,17.93,2.04,12174024,"metal",18.61,32),n(0,15.33,0,17.01,.63,14275523,"concrete",17.01,32);let o=i?28:10,a=i?6:3,c=(l,u)=>{let h=2*An*l/o,f=u/a*1.37;return[7.91*Math.sin(h)*Math.cos(f),15.63+4.31*Math.sin(f),7.91*Math.cos(h)*Math.cos(f)]};for(let l=0;l<o;l++)for(let u=0;u<a;u++)r([c(l,u),c(l+1,u),c(l+1,u+1),c(l,u+1)],7782361,"glass"),i&&l%2===0&&t.beam(...c(l,u),...c(l,u+1),.115,12174024,"metal");n(0,19.84,0,3.3,.17,8774397,"lit"),lc(t,0,16,6.46,7.91,5.42,13096409,"metal");for(let l=0;l<4;l++)s(0,0,0,An/4+l*An/2,()=>{if(n(0,1.04,16.48,9.12,1.67,14737110,"concrete",8.62,20),n(0,3.18,16.48,7.88,3.13,5399410,"metal",6.72,20),n(0,5.03,16.48,6.72,.69,14275523,"metal"),n(0,11.91,16.48,4.34,13.46,7967916,"metal",2.79,18),n(0,18.88,16.48,3.31,.67,14275523,"metal"),n(0,19.27,16.48,2.51,.19,5399410,"metal"),e(0,2.66,11.29,4.26,3.01,6.18,12174024,"metal"),t.beam(0,13.11,8.08,0,4.43,14.39,2.11,12636632,"metal"),!!i){for(let h of kt)t.beam(h*1.09,13.11,8.03,h*1.09,4.47,14.39,.31,8774397,"lit"),t.beam(h*2.19,2.51,9.68,h*2.19,2.51,14.41,.19,5399410,"metal");for(let h of[2.4,4.48,6.46,17.85]){let f=h<5?7.81:5.27-h*.115;n(0,h,16.48,f,.26,5399410,"metal",f,18)}for(let h=0;h<12;h++)s(0,0,16.48,h*An/6,()=>{e(0,3.24,3.74,.47,1.96,.29,8774397,"lit"),t.beam(0,5.62,2.14,0,18.45,1.44,.16,12174024,"metal")})}});if(i)for(let l of kt){for(let u of kt)t.tree(17.16*l,.14,7.14*u,5.74);t.tree(6.78*l,.14,16.54,5.51),s(16.34*l,0,0,l*ro,()=>{e(0,2.36,0,6.89,4.41,4.12,5399410,"metal"),e(0,4.57,0,7.28,.34,4.41,12174024,"metal"),t.win(0,2.77,2.11,5.64,2.19,12174024,5533832,5),t.hvac(0,4.76,0)})}}var Af={"services:5:0":Zg,"services:5:1":Kg,"services:5:2":Jg,"services:5:4":jg};var Ne=[-1,1],Ge=Math.PI/2;function dn(t,e=!1,n=!1){let{box:i,tree:s,near:r}=t;i(0,.055,-2.5,39.6,.11,34.9,7968342,"grass"),i(0,.15,-1.7,e?26.8:33.6,.08,26.4,e?12498079:14734784,"pave"),i(0,.195,11.6,e?5.2:3.9,.06,6.6,14340027,"pave"),i(0,.77,-19.1,39.3,1.38,1.23,5010236,"leaf"),i(0,.23,-14.33,27.1,.16,1.94,10059353,"stone"),i(0,.57,-14.37,26.71,.76,1.61,5010236,"leaf");for(let o of Ne)if(e?(i(o*19.03,.74,-2.37,1.2,1.38,34.4,5010236,"leaf"),n&&o>0||i(o*14.13,.57,-.31,1.05,.83,18.19,6652994,"leaf")):(i(o*19.03,.79,-2.37,.82,1.55,34.4,15986661,"concrete"),i(o*18.31,.69,-2.37,1.19,1.14,34.4,5010236,"leaf")),s(o*15.75,.1,-16.3,6.7,5796919),!!r){for(let a of[-18.41,-7.51,3.04,14.12])i(o*19.06,.82,a,1.42,1.57,1.45,e?12168600:15986661,"stone"),i(o*19.06,1.65,a,1.57,.16,1.6,15194558);if(e&&!(n&&o>0))for(let a of[-8.85,1.96])yi(t,o*15.67,a,a<0?5.86:4.77);for(let a=0;a<7;a++){let c=a*2.95+.4;t.ball(o*c,.79,-16.32,1.83,1.55,1.77,a%2?5010236:8558921,"leaf")}for(let a of[-11,-5,1,7,13])i(o*17.74,.6,a,.23,.95,.23,3621200,"metal"),i(o*17.74,1.11,a,.26,.24,.26,16768411,"lit")}}function yi(t,e,n,i){t.box(e,.92,n,.24,1.62,.24,7750966,"wood"),t.ball(e,i*.49,n,2.03,i*.73,2.1,4613938,"leaf"),t.ball(e,i*.72,n,1.33,i*.62,1.24,6521659,"leaf")}function pn(t,e,n){if(!t.open&&(t.box(0,4.2/2,0,2*9.52,4.2,2*8.5,e,n),t.box(0,1.62,8.5+.09,2.5,2.88,.18,7750966,"wood"),!!t.near)){for(let i of Ne)t.box(i*.62,2.31,8.5+.198,.92,.91,.062,4745082,"glass"),t.box(i*.62,.99,8.5+.19,.94,1.08,.095,9197114,"wood"),t.box(i*.16,1.51,8.5+.31,.088,.48,.16,12097367,"metal"),t.box(i*1.37,1.65,8.5+.14,.23,3.05,.32,3621200,"metal"),t.box(i*1.87,2.42,8.5+.22,.29,.75,.33,3621200,"metal"),t.box(i*1.87,2.42,8.5+.34,.23,.57,.17,16767900,"lit");t.box(0,3.21,8.5+.18,3.13,.29,.46,15986661)}}function Xt(t,e,n,i,s,r,o,a){let c=i+r/2;if(t.box(e,n-.21,i,s,.46,r,a,"stone"),t.roof(e,n,i,r,o,s,5266542,"slate",0,Ge),!!t.near){t.face([[e-s/2,n,c+.09],[e+s/2,n,c+.09],[e,n+o,c+.09]],a,"stone");for(let l of Ne)t.beam(e+l*s/2,n+.02,c+.15,e,n+o+.05,c+.15,.26,15986661);t.box(e,n,c+.11,s+.45,.2,.54,15986661),o<5&&t.ball(e,n+o*.41,c+.12,Math.min(1.7,o*.59),Math.min(1.7,o*.6),.29,13155238,"stone")}}function Gt(t,e,n,i,s){if(t.box(e,i-2.77,n,1.27,5.54,1.51,s,"brick"),!!t.near){t.box(e,i-.32,n,1.42,.18,1.64,15194558),t.box(e,i,n,1.55,.22,1.75,15194558);for(let r of Ne)t.drum(e,i+.4,n+r*.37,.56,.64,3621200,"metal")}}function Bt(t,e,n,i){t.box(e,n+.99,i-1.25,1.87,2,2.5,9078914,"stone"),t.roof(e,n+1.99,i-1.15,2.93,.86,2.24,3621200,"slate",0,Ge),t.win(e,n+1.11,i,1.23,1.57,15986661,4745082)}function ve(t,e,n,i,s=!1){if(t.win(e,n,i,1.77,2.53,15986661,4544357,2),!!t.near&&(t.box(e,n+1.37,i+.11,2.19,.17,.32,15194558,"stone"),t.box(e,n+.19,i+.147,1.7,.07,.083,15986661),s))for(let r of Ne)t.box(e+r*1.24,n,i+.084,.54,2.57,.15,4083265,"blind")}function bs(t,e,n=!1){for(let i of[1,2,3])t.at(0,0,0,i*Ge,()=>{let s=i===2,r=s?[-7.3,-3.64,0,3.64,7.3]:[-6.25,-2.09,2.09,6.25];for(let o=0;o<e;o++)for(let a of r)o===2?t.win(a,10.02,s?8.5:9.52,1.49,1.94,15194558,4544357,2):ve(t,a,2.41+o*4.2,s?8.5:9.52,n&&s)})}function _t(t,e,n,i,s){if(t.drum(e,i/2,n,s,i,15194558,"stone",.84*s,t.near?12:6),!!t.near)for(let r of[.44,i-.18])t.box(e,r,n,s*1.32,.36,s*1.32,15986661,"stone"),t.drum(e,r+(r<1?.23:-.23),n,s*1.26,.17,15986661,"stone",s,10)}function $g(t,e,n){let i=n?5534517:6981182;t.box(e,.18,12.35,10.77,.23,4.98,9149272,"grass");for(let s of Ne)if(t.box(e+s*5.01,.62,12.35,.59,.87,4.54,i,"leaf"),t.box(e,.62,12.35+s*1.95,10,.87,.59,i,"leaf"),!!t.near)for(let r=Math.abs(e)>10?3:1;r<5;r++)t.ball(e+s*r*.98,.73,12.38,1.23,.93+.25*(r%2),1.35,r%2?i:8559945,"leaf")}function _s(t,e,n){t.drum(e,.41,n,4.28,.46,12825493,"stone",4.52,16),t.drum(e,.65,n,4.07,.09,5354181,"pool",4.07,16),t.near&&(t.drum(e,1.32,n,.86,1.36,15194558,"stone",.36),t.drum(e,1.91,n,.68,.47,15194558,"stone",2.07),t.drum(e,2.19,n,1.77,.12,7195346,"pool"),t.ball(e,2.51,n,.62,.75,.62,15986661,"stone"))}function Rf(t,e){dn(t,!0);let n=e?11231047:15130575,i=e?"brick":"stone";pn(t,n,i),t.box(0,6.39,0,9.52*2,4.38,8.5*2,n,i),bs(t,2,!e),t.box(0,8.67,0,19.8,.36,17.73,15194558,"stone"),t.roof(0,8.85,0,20.25,5.17,18.03,e?5461860:5266542,"slate",e?4.5:6.05);for(let s of Ne){for(let r of[2.41,6.61])for(let o of[3.92,7.36])ve(t,s*o,r,8.5,!e);if(t.near){for(let r of Ne)if(t.box(s*9.52,4.42,r*8.5,.39,8.34,.39,13745830,"stone"),e)for(let o=0;o<11;o++)t.box(s*(9.52+.02),.67+.72*o,r*(8.5+.02),.77,.41,.77,14733496,"stone");Bt(t,s*7.02,9.16,8.64),t.at(0,0,0,Math.PI,()=>Bt(t,s*4.9,9.18,8.68))}if(Gt(t,s*8.34,-1.1,14.33,e?9784635:12692111),$g(t,s*(s===(e?-1:1)?10.77:10),!e),t.near)for(let r of[-6.25,6.25])t.box(s*10.43,.32,r,1.21,.29,1.46,9865583,"stone"),t.box(s*10.43,.47,r,.37,.14,.39,16763015,"lit")}if(t.box(0,4.36,0,19.31,.26,17.27,15194558,"stone"),e){t.box(0,6.53,8.5+.29,5.36,4.46,.74,9981241,"brick"),ve(t,0,6.33,8.5+.66),Xt(t,0,9.06,6.86,6.57,5.5,2.47,15194558);for(let s of Ne)_t(t,s*2.19,10.18,3.99,.56),t.box(s*2.53,6.46,9.25,.48,4.19,.34,15194558,"stone"),t.tree(s*16.3,.15,7.92,7.65,5534006);t.box(0,4.1,9.62,5.76,.46,2.77,15194558,"stone"),_s(t,-10.78,12.35)}else{ve(t,0,6.59,8.5);for(let s of[-4.56,-1.87,1.87,4.56])_t(t,s,11.56,8.58,.86);if(Xt(t,0,8.98,8.4,10.94,8.6,3.67,15194558),t.box(0,.22,10.55,10.85,.11,4.54,12956570,"stone"),t.near)for(let s of[-4.56,-1.87,1.87,4.56])t.drum(s,.32,12.48,.48,.11,16763777,"lit");_s(t,10.78,12.37)}}function Qg(t,e,n){let r=t.near?15:8;if(t.drum(e,6.04,n,5.22,12,14996922,"stone",5.22,r),t.drum(e,15.74,n,5.93,7.26,3953257,"slate",.13,r),!!t.near){for(let o of[.65,4.31,8.53,11.63,12])t.drum(e,o,n,5.22+.49,.29,15986661,"stone",5.22+.39,r);for(let o of[0,Math.sign(e),2*Math.sign(e)])t.at(e,0,n,o*Math.PI*.4,()=>{for(let a of[2.41,6.61,10.37])t.win(0,a,5.22/2,1.14,2.03,15194558,4872289,1)});t.drum(e,19.58,n,.13,1.08,12097367,"metal"),t.ball(e,19.7,n,.51,.51,.51,12097367,"metal")}}function kg(t){dn(t,!0);let e=14404268;pn(t,e,"stone"),t.box(0,7.85,0,2*9.52,7.3,2*8.5,e,"stone"),bs(t,3),t.roof(0,11.6,0,19.93,5.91,17.89,4281450,"slate");for(let n of[4.23,8.42,11.49])t.box(0,n,0,19.7,.31,17.77,15986661,"stone");for(let n of Ne){Qg(t,n*12.22,7.65),Gt(t,n*7.07,-4.85,16.8,11699301);for(let i of[2.41,6.56,10.06])for(let s of[3.41,6.81])ve(t,s*n,i,8.5);if(_t(t,n*2.06,10.72,4.05,.57),t.box(n*2.44,8.03,8.93,.57,7.39,.87,15194558,"stone"),t.tree(n*15.44,.14,-4.87,7),!!t.near){Bt(t,n*5.64,11.59,8.84),t.at(0,0,0,n*Ge,()=>Bt(t,0,11.59,9.84));for(let i=0;i<7;i++)t.ball(n*(6+i*1.46),1.02,12.85+.8*Math.sin(i),1.83,1.74,1.65,5010236,"leaf")}}ve(t,0,6.46,8.5),ve(t,0,10.03,8.5),t.box(0,4.19,9.94,5.73,.45,3.09,15194558,"stone"),Xt(t,0,11.97,8.52,5.73,2.54,2.98,15986661),t.near&&t.rail(0,4.42,11.35,5.47,1.12,12097367)}function Cf(t,e,n,i,s=!1){t.box(0,.224,n+1.47,e,.087,3.08,12823696,"wood"),t.box(0,3.99,n+1.52,e+.16,.37,3.2,15656921,"wood"),t.box(0,4.48,n+1.46,e+.31,.23,3.5,6513771,"slate",0,.24);let o=(e-.6)/(i-1);for(let a=0;a<i;a++){let c=o*(a-(i-1)/2);t.box(c,2.06,n+2.72,.24,3.7,.24,15656921,"wood"),t.near&&(t.box(c,.92,n+2.72,.53,1.41,.53,12364186,"stone"),t.box(c,1.57,n+2.72,.61,.19,.61,15986661,"wood"),a<i-1&&(!s||Math.abs(c+o/2)>1.5)&&t.rail(c+o/2,.27,n+2.72,o,1.02,15656921),a>0&&t.beam(c,3.03,n+2.72,c-.69,3.88,n+2.72,.14,15656921),a<i-1&&t.beam(c,3.03,n+2.72,c+.69,3.88,n+2.72,.14,15656921))}}function e2(t){dn(t,!0);let e=12104619;pn(t,e,"wood"),t.box(0,6.66,0,9.52*2,4.92,8.5*2,e,"wood"),bs(t,2),t.box(0,9.12,0,19.81,.39,17.85,15986661,"wood"),t.roof(0,9.3,0,20.25,4.96,18.21,4605776,"slate",5.1),Cf(t,25.08,8.5,8,!0);for(let n of Ne){for(let i of[4.04,7.14])ve(t,n*i,2.32,8.5);t.at(0,0,0,n*Ge,()=>Cf(t,17.02,9.52,6)),Gt(t,n*8.02,-3.64,14.76,9331794),t.near&&(t.at(0,0,0,n*Ge,()=>Bt(t,-1.78,9.66,9.75)),t.rail(n*10.88,.18,14.46,14.94,1.25,15986661),t.tree(n*15.86,.16,.77,6.38))}for(let n of[3.32,7.22])ve(t,n,6.91,8.5),Bt(t,n,9.59,8.94);t.box(-2.87,7.21,8.71,8.09,5.31,3.25,11184031,"wood"),t.box(-2.87,9.71,8.71,8.46,.38,3.65,15986661),Xt(t,-2.87,10.1,5.46,8.99,10.65,4.26,e);for(let n of[-5.37,-2.87,-.37])ve(t,n,7.09,10.335);if(t.win(-2.87,11.51,10.91,1.09,1.55,15986661,4745082),t.box(0,12.62,-1.34,12.51,1.93,6.97,3621200,"slate"),t.near)for(let n of Ne)t.rail(0,13.58,-1.34+n*3.41,12.44,1.11,3621200),t.at(n*6.17,0,-1.34,Ge,()=>t.rail(0,13.58,0,6.91,1.11,3621200))}function _i(t,e,n,i,s){if(t.box(e,.23,n,i+.84,.19,s+.85,15986661,"stone"),t.box(e,.334,n,i+.22,.046,s+.22,2128009,"stone"),t.box(e,.36,n,i,.054,s,4241618,"pool"),!!t.near){for(let r of[0,.72]){let o=e+i/2-1.33-r,a=n-s/2;t.drum(o,.66,a-.22,.09,.76,3621200,"metal"),t.drum(o,.66,a+.53,.09,.76,3621200,"metal"),t.box(o,1.04,a+.155,.09,.09,.8,15986661,"metal")}for(let r=0;r<3;r++)t.box(e-i/2+r*.45+.22,.39,n,.45,.05,s*.7,7456984-r*525825,"pool")}}function zi(t,e,n,i){if(t.near)for(let s=0;s<i;s++){let r=e+2.09*s;t.box(r,.51,n,1.34,.43,3.12,7750966,"wood"),t.box(r,.77,n+.48,1.39,.17,2.31,15986661),t.box(r,1.12,n-1.1,1.39,.18,1.38,15986661,"plain",0,.57),t.box(r,1.45,n-1.32,1.03,.17,.46,15194558,"plain",0,.57)}}function oo(t,e,n,i){let s=2*e/n;for(let r=0;r<=n;r++){let o=r*s-e;if(t.box(o,2.16,i,.53,4,.71,13741443,"plaster"),!!t.near&&(t.box(o,.65,i,.72,.83,.91,11701864,"stone"),t.box(o,2.41,i,.77,.23,.95,15194558,"stone"),r!==n))for(let a=0;a<11;a++){let c=(a+.5)/11,l=2.39+1.45*Math.sqrt(1-(2*c-1)**2);t.box(o+s*c,(l+4.17)/2,i,s/11,4.17-l,.65,14860436,"plaster");let u=d=>[o+s*d,2.39+1.45*Math.sqrt(1-(2*d-1)**2)],h=u(a/11),f=u((a+1)/11);t.beam(h[0],h[1],i+.33,f[0],f[1],i+.33,.24,15194558,"stone")}}}function t2(t){dn(t);let e=15255449,n=12412739;pn(t,e,"plaster"),t.box(0,6.51,-.86,2*9.52,4.62,18.72,e,"plaster"),t.box(0,2.1,-9.36,2*9.52,4.2,1.72,e,"plaster"),t.roof(0,8.82,-.86,20.77,3.84,20.08,n,"tile",5.72);for(let i of Ne){for(let s of[4.04,7.43])ve(t,s*i,2.43,8.5),ve(t,s*i,6.57,8.5,!0);t.at(0,0,0,i*Ge,()=>{let s=i<0?15.84:9.52;for(let r of[-7,-2.63,2.45,6.77])ve(t,r,2.42,s),ve(t,r,6.52,s,!0)}),t.tree(i*16.59,.1,-12.56,6.77)}t.at(0,0,0,Math.PI,()=>{for(let i of[-13.32,-8.13,-4.1,.17,4.44,8])for(let s of[2.42,6.52])ve(t,-i,s,10.22)}),t.box(-12.68,4.41,.53,6.32,8.82,21.5,14990737,"plaster"),t.roof(-12.03,8.84,.53,22.8,3.82,10.73,n,"tile",5.08,Ge),t.box(-12.68,4.17,11.36,6.78,.35,4.4,e,"plaster"),oo(t,2.41,1,10.34),t.at(-12.71,0,0,0,()=>oo(t,2.63,1,13.21)),t.box(0,4.23,9.54,5.31,.32,2.44,e,"plaster");for(let i of[-14.04,-11.38])ve(t,i,2.38,11.28),ve(t,i,6.52,11.28);t.win(0,6.38,8.5,2.42,3.47,7750966,4745082,2),t.near&&(t.rail(0,4.39,10.62,5.21,1.19,3621200),t.rail(-12.68,4.36,13.44,6.72,1.18,3621200));for(let i of[-8.54,-3.21,2.12,7.45])yi(t,13.92,i,5.88);Gt(t,6.46,-3.04,13.42,14134922),_i(t,9.27,11.96,11.56,4.53),zi(t,-8.09,12.15,3)}function ch(t,e,n,i){t.drum(e,n,i,7.79,.1,15986661,"concrete",7.79,t.near?28:10),t.drum(e,n+.09,i,7.12,.13,6446677,"concrete",7.12,t.near?28:10);for(let s of Ne)t.box(e+s*1.17,n+.18,i,.61,.075,3.89,15986661);if(t.box(e,n+.18,i,1.84,.075,.61,15986661),!!t.near)for(let s=0;s<8;s++)t.drum(e+Math.sin(s*Math.PI/4)*4.12,n+.15,i+Math.cos(s*Math.PI/4)*4.12,.19,.23,16762243,"lit")}function Ht(t,e,n,i,s,r,o=15986661){if(t.box(e,n,i,s,.46,r,o,"concrete"),!!t.near){t.box(e,n-.234,i+r/2-.24,s-.58,.048,.11,16635817,"lit"),t.box(e,n+.22,i,s-.57,.081,r-.57,12564651,"pave");for(let a of Ne)t.box(e,n+.3,i+a*(r/2-.09),s,.16,.18,o,"metal"),t.box(e+a*(s/2-.09),n+.3,i,.18,.16,r,o,"metal")}}function en(t,e,n,i,s,r,o,a=6455440){if(t.box(e,n+r/2,i,s,r,o,a,"glass"),!!t.near)for(let c of Ne){let l=Math.ceil(s/2.45),u=Math.ceil(o/2.45);for(let h=0;h<=l;h++)t.box(e+s*(h/l-.5),n+r/2,i+c*o/2,.14,r,.16,3621200,"metal");for(let h=1;h<u;h++)t.box(e+c*s/2,n+r/2,i+o*(h/u-.5),.13,r,.14,3621200,"metal");for(let h of[.33,r-.68])t.box(e,n+h,i+c*o/2,s,.09,.12,3621200,"metal"),t.box(e+c*s/2,n+h,i,.12,.09,o,3621200,"metal")}}function ys(t){dn(t),pn(t,12103841,"concrete");for(let e of Ne)if(t.win(e*5.84,2.12,8.5,6.93,3.35,3621200,5470085,3),t.at(0,0,0,e*Ge,()=>{for(let n of[-4,4])t.win(n,2.12,9.52,6.11,3.36,3621200,5665932,3)}),t.at(0,0,0,Math.PI,()=>t.win(e*4.5,2.12,8.5,7.86,3.11,3621200,4745082,3)),t.near){t.tree(e*16.03,.15,5.83,6.48,6982722);for(let n=0;n<6;n++)t.box(e*(1.54+n*.12),2.19,8.78,.074,3.81,.54,7750966,"wood")}}function n2(t){ys(t);for(let e of Ne){let n=e*9.16,i=e*1.61-.46;en(t,e*11.61,.2,i-.48,4.16,3.94,13.88),Ht(t,n,4.21,i,11.86,16.42),en(t,n,4.38,i-.95,10.77,4.28,12.35,7702931),Ht(t,n,8.74,i-.19,12.17,15.26),t.box(e*14.23,6.48,i-3.93,.93,4.46,7.06,15986661,"stone"),t.box(e*10.76,6.51,i-7.03,7.25,4.51,.88,15986661,"stone"),t.near&&t.rail(n,4.47,i+7.85,11.39,1.08,3621200)}en(t,0,4.22,-.82,6.57,7.26,17.68,4413541),t.box(0,7.86,-9.69,6.82,7.19,.4,3621200,"metal");for(let e of Ne)t.box(e*3.32,7.86,-.82,.54,7.39,18.71,4737869,"metal");Ht(t,0,11.62,-.82,7.24,18.95,5658973),ch(t,9.16,9.04,1.82),t.near&&(t.hvac(0,11.9,-7.43,.83),t.hvac(0,11.9,-4.74,.83),t.drum(-14.65,1.95,8.27,.16,3.56,3621200,"metal"),t.drum(-14.65,3.77,8.27,4.26,.95,15986661,"plain",.27,8)),_i(t,-8.67,12.06,12.18,4.45),zi(t,4.21,12.02,4)}function i2(t){ys(t),t.box(-12.26,2.16,-.56,5.39,4.21,20.25,13289666,"concrete"),t.box(11.9,2.16,-5.61,4.75,4.21,10.39,14078666,"stone"),t.box(0,2.2,-9.78,19.04,4.09,2.56,10853520,"concrete"),t.box(0,4.23,4.13,20.11,.38,9.95,3621200,"metal");for(let[e,n,i,s]of[[-9.85,-.46,11.86,22.94],[5.7,-6.36,19.2,11.14]])Ht(t,e,4.43,n,i,s),en(t,e,4.68,n,i-.5,4.12,s-.5,6912130),Ht(t,e,8.99,n,i+.09,s+.09),t.box(e,9.32,n,i-.73,.17,s-.74,8560207,"grass");t.box(2.94,4.54,4.01,13.57,.33,9.95,14866115,"pave"),t.box(-12.38,1.73,9.6,4.52,2.99,.28,4870227,"blind"),t.at(0,0,0,Math.PI,()=>{for(let e of[-11.3,-5.2,.3,5.7,11.4])t.win(e,2.13,11.07,3.68,1.89,3621200,4745082)});for(let e of[-14.14,-5.15,5.18,14.43]){let n=e<-5.14?10.21:-1.32;t.box(e,2.28,n,.64,4.51,.71,15986661,"stone")}if(t.near){for(let e of[-5.66,-.66,4.34])t.at(0,0,e,-Ge,()=>t.win(0,2.13,14.95,3.68,2.9,3621200,4745082));for(let e of[-8.66,-4.44,-1.59])t.at(0,0,e,Ge,()=>t.win(0,2.13,14.28,2.03,1.38,3621200,4745082));t.rail(2.94,4.71,8.88,13.47,1.22,3621200),t.at(9.61,4.71,3.88,Ge,()=>t.rail(0,0,0,9.82,1.22,3621200)),t.hvac(-10.2,9.39,-7.14,1.32),t.hvac(-6.26,9.39,-7.14,1.32);for(let e=0;e<13;e++)t.box(-3.65,6.71,1.62+e*.49,.42,4.22,.18,7750966,"wood");for(let e=0;e<6;e++)t.ball(13.16,.93,1.54+e*1.82,2.31,1.65,2.46,5010236,"leaf")}ch(t,9.08,9.44,-6.35),t.box(1.33,.206,11.98,21.33,.12,5.86,13223101,"pave")}function s2(t){ys(t),t.box(12.27,2.23,-.24,5.49,4.45,17.79,12826789,"stone"),t.box(-11.45,2.08,-3.32,3.85,4.15,11.28,3621200,"metal"),t.box(10.98,1.89,8.78,7.41,3.34,.41,7430998,"blind"),Ht(t,1.91,4.4,-.16,28.77,19.64,14539721),en(t,-1.56,4.62,-1.33,21.53,4.27,14.48),Ht(t,-1.47,9.11,-1.04,23.88,16.49,13747375),en(t,-3.25,9.36,-1.95,18.72,3.96,12.22,5138800),Ht(t,-3.18,13.49,-1.91,21.72,14.77,3621200);for(let e of Ne)if(t.box(e*3.48,6.87,8.27,.85,13.17,2.21,10980206,"stone"),t.box(e*11.88,6.71,-3.06,.82,4.11,11.23,12627342,"stone"),!!t.near){t.rail(e*7.98,4.67,9.39,7.93,1.24,3621200),t.box(e*7.98,4.97,8.54,6.57,.73,.93,12234135,"stone");for(let n=0;n<5;n++)t.ball(e*(5.33+n*1.3),5.54,8.54,1.48,1.04,1.12,n%2?5010236:8558670,"leaf")}if(t.box(0,13.17,8.19,7.71,.59,2.25,12035469,"stone"),en(t,0,4.62,7.26,6.22,8.29,2.52,3425875),t.near){t.rail(-4.75,9.38,7,16.97,1.14,3621200),t.hvac(-9.44,13.76,-6.18,1.1),t.at(15.03,0,0,Ge,()=>{for(let e of[-5.33,-.7,3.94])t.win(e,2.11,0,3.13,1.48,3621200,4745082)}),t.at(-13.38,0,0,-Ge,()=>t.win(-3.21,2.14,0,8.92,3.37,3621200,4745082,4));for(let e=0;e<6;e++)t.box(-5.65,13.94,-6.92+e*1.73,4.63,.18,1.57,4085360,"solar",0,.13)}_i(t,-11.54,11.93,8.78,4.87),t.box(10.91,.21,12.11,8.68,.15,5.57,11908012,"pave");for(let e of[-5.41,4.97])t.box(e,.64,12.28,1.91,1.04,3.83,5010236,"leaf")}function ao(t){let e=t.near?26:12,n=(i,s,r)=>{let o=(i/e-.5)*Math.PI;return[Math.sin(o)*(14.5-s*3.94),r,14.83-Math.cos(o)*(5.7-s*3.12)]};for(let i=0;i<e;i++)if(t.face([n(i,1,.238),n(i+1,1,.238),n(i+1,0,.238),n(i,0,.238)],13945531,"pave"),t.near)for(let s of[0,1])t.beam(...n(i,s,.239),...n(i+1,s,.239),.14,15194558,"stone");for(let i of Ne){yi(t,i*16.23,12.35,4.59);for(let s=0;s<6;s++)t.ball(i*(3.15+s*1.22),.91,13.14+s*s*.041,1.44,1.35,1.48,5010236,"leaf")}}function r2(t){dn(t,!0,!0),ao(t);let e=15195590,n=5002601;pn(t,e,"stone"),t.box(0,6.42,0,9.52*2,4.44,8.5*2,e,"stone"),t.box(0,8.67,0,19.46,.32,17.45,15986661,"stone"),t.roof(0,8.83,0,20.48,4.45,18.18,n,"slate",4.19);for(let i of Ne){t.box(i*10.77,4.34,.6,2.5,8.68,5.86,14208437,"stone"),t.roof(i*9.91,8.68,.6,6.01,2.69,6.84,n,"slate"),t.box(i*5.17,4.32,-9.83,4.8,8.64,2.66,e,"stone"),t.roof(i*5.17,8.64,-8.24,5.92,3.19,7.13,n,"slate");for(let s of[2.41,6.55]){for(let r of[3.77,7.25])ve(t,i*r,s,8.5);t.at(0,0,0,i*Ge,()=>{t.win(-i*.6,s,12.02,2.68,2.56,15986661,4745082,3);for(let r of[-5.59,5.98])ve(t,i*r,s,9.52)}),t.at(0,0,0,Math.PI,()=>{ve(t,i*5.17,s,11.16),ve(t,i*1.49,s,8.5)})}Gt(t,i*5.27,-2.6,14.03,12826782),Bt(t,i*7.16,8.95,8.69),_t(t,i*1.97,10.64,8.42,.65),_t(t,i*4.49,10.64,8.42,.71),t.near&&yi(t,i*8.76,9.53,3.44)}if(ve(t,0,6.54,8.5),Xt(t,0,8.86,6.07,10.98,10.75,4.47,15986661),t.box(14.82,.18,-1.05,5.59,.14,19.94,14601652,"pave"),_i(t,14.81,-.37,3.96,11.61),t.near){t.at(14.81,0,-8.03,Ge,()=>zi(t,-.92,0,2)),t.at(14.81,0,7.21,-Ge,()=>zi(t,-.92,0,2));for(let i of Ne)t.rail(i*3.29,.29,11.06,3.61,.83,15986661);t.tree(-13.88,.21,6.41,6.17,6392632)}}function o2(t){if(dn(t),pn(t,14859406,"plaster"),t.box(0,6.47,0,9.52*2,4.54,8.5*2,14859406,"plaster"),t.box(0,4.17,9.52,18.83,.28,2.78,14859406,"plaster"),t.roof(0,8.72,0,20.86,3.97,19.83,12280382,"tile",6.05),t.box(-12.31,4.35,-2.38,5.58,8.7,12.24,15189405,"plaster"),t.roof(-11.82,8.69,-2.51,14.75,3.09,8.41,12280382,"tile",3.64,Ge),t.box(-12.93,2.35,8.04,6.36,4.7,8.61,14334612,"plaster"),t.roof(-12.83,4.7,8.03,7.66,2.37,9.95,12280382,"tile"),t.box(-12.94,1.92,12.39,4.83,3.52,.16,7358260,"wood"),t.near){t.box(-12.94,1.92,12.5,.15,3.52,.1,3621200);for(let i of[.65,3.21])t.box(-12.94,i,12.5,4.77,.12,.12,3621200)}oo(t,9.03,5,10.26);for(let i of[-7.21,-3.64,0,3.64,7.21])i&&ve(t,i,2.41,8.5),ve(t,i,6.38,8.5,i!==0),t.near&&i!==0&&t.box(i,4.89,8.85,2.47,.46,.68,11558723,"tile");t.at(0,0,0,Math.PI,()=>{for(let i of[-7.27,-3.7,-.1,3.81,7.64,12.31])for(let s of[2.42,6.52])ve(t,i,s,8.5)});for(let i of[2.42,6.52])t.at(0,0,0,Ge,()=>{for(let s of[-6.19,-2.04,2.09,6.23])ve(t,s,i,9.52,!0)}),t.at(0,0,0,-Ge,()=>{for(let s of[-6.19,-2.23,1.67])ve(t,s,i,15.1);if(i<3)for(let s of[6.24,9.95])ve(t,s,i,16.11)});ve(t,-12.33,6.52,3.74,!0),t.box(0,.2,12.05,19.38,.11,5.73,13934973,"pave"),_s(t,6.01,12.21),Gt(t,6.71,-3.66,13.12,15058854);for(let i of Ne)if(t.box(i*9.93,.93,14.59,15.61,1.65,.71,14859406,"plaster"),t.box(i*9.93,1.81,14.59,15.63,.22,.77,12280382,"tile"),t.near)for(let s of[5.36,11.18,17.36])t.box(s*i,1.39,14.41,.98,2.65,.97,15194558,"stone"),t.box(s*i,2.8,14.41,1.08,.28,1.08,12280382,"tile");oo(t,2.18,1,14.09),t.roof(0,4.14,14.08,5.12,.62,1.39,12280382,"tile",.46);for(let i of[-8.67,-4.46,-.28,4.18,8.89])yi(t,13.82,i,6.94)}function co(t,e,n,i,s,r,o){let a=e/2,c=n/2,l=i+s;for(let u=0;u<4;u++)t.at(0,0,0,Ge*u,()=>{let h=u%2?c:a,f=u%2?a:c;if(t.face([[-h,i,f],[h,i,f],[h-r,l,f-r],[r-h,l,f-r]],o,"slate"),!!t.near){t.beam(h,i,f,h-r,l,f-r,.12,3621200,"metal");for(let d of Ne)Bt(t,d*(h-3.21),i+.15,f-.11)}});t.box(0,i,0,e+.14,.29,n+.14,15194558,"stone"),t.box(0,l,0,e-r*2+.34,.29,n-r*2+.34,11577497,"metal")}function a2(t){dn(t,!0),pn(t,14932937,"stone"),t.box(0,6.47,0,9.52*2,4.54,8.5*2,14932937,"stone"),t.box(0,4.25,0,19.38,.29,17.35,15986661,"stone"),bs(t,2),co(t,20.05,18.04,8.74,3.94,2.53,5398644);for(let n of Ne){for(let i of[4.88,7.55])for(let s of[2.41,6.54])ve(t,n*i,s,8.5);t.box(n*3.25,4.48,8.5+.15,.81,8.56,.53,15194558,"stone"),_t(t,n*1.88,11.04,8.47,.74),_t(t,n*3.96,11.04,8.47,.82),t.box(n*3.78,.57,13.31,1.03,.79,2.56,15194558,"stone"),t.near&&(t.drum(n*3.78,1.34,13.41,.9,.88,11969674,"stone",1.43),t.ball(n*3.78,2.08,13.41,1.52,1.3,1.52,5010236),t.tree(n*11.36,.12,10.84,5.34),t.box(n*6.89,4.56,8.82,4.89,.35,.9,15194558,"stone"),t.rail(n*6.89,4.74,9.21,4.83,.93,3621200))}ve(t,0,6.46,8.5),Xt(t,0,8.91,8.01,9.75,7.88,3.98,15986661);for(let n of[-3.34,3.34])t.hvac(n,12.86,-2.88,1.07);if(t.box(0,12.95,.63,3.04,.27,4.87,3621200,"metal"),t.box(0,13.11,.63,2.77,.11,4.55,4745082,"glass"),t.near){for(let n of[-.43,.69,1.81])t.box(0,13.2,n,2.97,.1,.14,15986661,"metal");t.box(0,13.2,.63,.12,.11,4.63,15986661,"metal")}}function lh(t,e,n,i,s,r){t.box(e,s/2,n,i,s,i,13943976,"stone"),t.roof(e,s,n,i+.69,r,i+.69,4214630,"slate"),t.box(e,s+r,n,.13,1.53,.13,12097367,"metal");for(let a of[Math.sign(e)*Ge,n<0?Math.PI:0])t.at(e,0,n,a,()=>{for(let c=2.44;c<s-1;c+=4.2)t.win(0,c,i/2,1.87,2.56,15194558,4544357,2);t.near&&Bt(t,0,s+.09,i/2+.12)});if(t.near){for(let a=4.18;a<s-.8;a+=4.2)t.box(e,a,n,i+.33,.3,i+.33,15194558,"stone");t.box(e,s-.21,n,i+.46,.42,i+.46,15986661,"stone"),t.ball(e,s+r+.39,n,.44,.44,.44,12097367,"metal")}}function c2(t){dn(t,!0),pn(t,14668214,"stone"),t.box(0,7.89,0,2*9.52,7.38,2*8.5,14668214,"stone");for(let n of[4.23,8.42,11.59])t.box(0,n,0,19.61,.26,17.53,15986661,"stone");t.roof(0,11.71,0,19.97,4.89,18.06,5266542,"slate",5.29);for(let n of Ne){for(let i of Ne)lh(t,9.79*n,8.27*i,4.38,12.4,6.46);for(let i of[2.41,6.54,10.11])ve(t,4.99*n,i,8.5),t.at(0,0,0,Math.PI,()=>ve(t,4.59*n,i,8.5)),t.at(0,0,0,Ge*n,()=>{for(let s of[-3.15,2.96])t.win(s,i,9.52,1.96,2.42,15194558,4745082)});t.box(n*2.62,6.1,8.5+.43,.71,11.52,.91,15194558,"stone"),_t(t,n*1.99,10.53,3.95,.53),t.near&&(Bt(t,n*4.89,11.78,8.92),t.rail(n*4.95,4.46,9.2,3.32,.94,3621200),t.box(n*4.95,4.26,8.93,3.44,.44,1.08,15986661,"stone")),yi(t,n*13.26,12.54,5.56)}t.at(0,0,0,Math.PI,()=>{for(let n of[2.41,6.54,10.11])ve(t,0,n,8.5);t.near&&Bt(t,0,11.78,8.92)}),t.box(0,8.01,8.86,5.01,7.48,.86,15457729,"stone"),t.box(0,4.04,9.78,5.45,.49,2.83,15986661,"stone"),t.win(0,6.39,9.29,2.59,2.88,15194558,4745082,3),t.win(0,10.03,9.29,1.72,1.94,15194558,4745082),Xt(t,0,12.09,6.4,6.38,6.89,4.53,14668214),_s(t,-7.01,12.17),t.near&&t.rail(0,4.3,11.01,5.28,1.04,12097367)}function l2(t){dn(t,!0),pn(t,10901313,"brick"),t.box(0,6.42,0,9.52*2,4.44,8.5*2,10901313,"brick"),bs(t,2),t.box(0,4.17,0,19.39,.24,17.29,15194558,"stone"),co(t,19.84,17.98,8.62,4.82,2.19,5000280);for(let i of Ne){for(let s of[3.58,7.34]){for(let r of[2.41,6.55])ve(t,s*i,r,8.5);t.near&&(t.box(s*i,4.23,8.81,2.91,.21,.91,13615009,"stone"),t.rail(s*i,4.36,9.23,2.86,.93,3621200))}if(t.box(i*2.19,6.51,8.95,.44,12.8,.97,15194558,"stone"),t.box(i*9.45,4.3,8.5,.56,8.51,.55,9782575,"brick"),Gt(t,i*7.59,-4.92,15.26,9782575),yi(t,i*14.19,11.9,5.15),t.box(i*8.53,.67,13.41,9.21,1.14,1.15,5010236,"leaf"),!!t.near){for(let s=0;s<10;s++)t.box(i*9.32,.7+.83*s,8.5+.08,.93,.36,.51,15194558,"stone");for(let s of[-6.06,6.06])t.box(i*9.63,4.32,s,.44,.29,2.32,15194558)}}t.box(0,8.61,8.89,4.42,9.53,1.55,11953482,"brick");for(let i of[6.43,10.21])ve(t,0,i,9.665);for(let i=0;i<4;i++){let s=5.33-i*1.13;t.box(0,13.23+i*.63,8.25,s,.71,2.95,10901313,"brick"),t.box(0,13.54+i*.63,8.25,s+.27,.17,3.31,15986661,"stone")}t.box(0,3.66,9.22,5.12,.48,1.87,15986661,"stone"),t.near&&(t.box(0,8.35,9.78,4.99,.28,.54,15986661,"stone"),t.box(0,12.35,9.78,5.09,.27,.42,15986661,"stone"),t.ball(0,14.27,9.98,1.23,1.24,.33,12097367,"metal"),t.rail(0,13.64,-6.73,15.51,.83,3621200),t.hvac(2.87,13.65,-3.76,1.04)),_s(t,-6.15,11.08)}function h2(t){dn(t,!0),pn(t,14402721,"stone"),t.box(0,6.59,0,2*9.52,4.78,2*8.5,14402721,"stone"),t.box(0,4.21,0,19.38,.32,17.31,15194558,"stone"),t.roof(0,8.96,0,20.34,7.56,18.4,4215661,"slate",4.36),t.at(0,0,0,Math.PI,()=>{for(let n of[-7.3,-3.64,0,3.64,7.3])for(let i of[2.41,6.54])ve(t,n,i,8.5);if(t.near)for(let n of[-5.23,0,5.23])Bt(t,n,9.03,9.05)});for(let n of Ne)if(t.at(0,0,0,n*Ge,()=>{for(let i of[-5.63,0,5.63])for(let s of[2.41,6.54])ve(t,i,s,9.52);Bt(t,0,9.17,9.96)}),lh(t,n*8.52,8.41,5.72,9.13,5.47),t.box(n*4.66,6.83,9.11,2.54,5.31,1.49,15194558,"stone"),ve(t,n*4.49,2.41,8.5),ve(t,n*4.66,6.68,9.855),Gt(t,n*6.62,-3.99,15.19,12023897),_t(t,n*2.63,11.49,4.04,.69),t.box(n*3.32,7.34,10.51,.67,6.39,.69,15194558,"stone"),t.near){t.beam(n*3.44,10.34,11.21,0,16.77,11.21,.24,15194558,"stone"),t.box(n*8.48,.63,13.23,8.22,1.03,1.09,5010236,"leaf");for(let i=0;i<7;i++)t.ball(n*(5.16+i*1.18),1.19,13.23,1.37,1.15,1.31,6981182)}if(t.box(0,4.21,10.32,7.27,.46,4.04,15986661,"stone"),t.box(0,7.36,9.32,6.72,5.84,1.82,14272684,"stone"),t.win(0,6.39,10.23,3.74,3.67,7750966,4745082,3),Xt(t,0,10.47,5.65,8.96,10.89,6.86,15194558),t.win(0,12.81,11.33,1.76,2.54,15194558,4745082),t.near){t.rail(0,4.45,12.22,7.11,1.08,3621200);for(let n of Ne)t.at(n*3.45,0,11.38,Ge,()=>t.rail(0,4.45,0,1.74,1.08,3621200))}}function ei(t,e,n,i=!1){if(dn(t,!0),pn(t,e,n),t.box(0,6.46,0,9.52*2,4.52,8.5*2,e,n),t.box(0,8.67,0,19.66,.32,17.64,15194558,"stone"),t.box(0,4.24,0,19.37,.22,17.29,14273974,"stone"),bs(t,2,i),!!t.near)for(let s of Ne)for(let r of Ne)t.box(s*9.52,4.31,r*8.5,.33,8.51,.33,15194558,"stone"),t.box(s*9.52,.61,r*8.5,.49,.96,.49,12824982,"stone")}function bi(t,e,n,i,s){if(t.box(e,.32,n,i,.33,1.48,11640195,"stone"),t.box(e,.63,n,i-.19,.48,1.29,6322754,"leaf"),!t.near)return;let r=Math.round(i/.67);for(let o=0;o<r;o++){let a=e+i*((o+.5)/r-.5);t.ball(a,.92,n+Math.sin(o)*.31,.76,.52,.87,o%3?8624980:5402943),t.ball(a,1.13,n+Math.sin(o)*.31,.42,.33,.39,o%3?s:16767913)}}function kn(t,e,n,i){if(t.win(e,n-.23,i,1.88,2.13,15194558,5004388),!t.near)return;let s=r=>[e-Math.cos(r*Math.PI/8)*.9,n+.81+Math.sin(r*Math.PI/8)*.73,i+.14];for(let r=0;r<8;r++)t.face([[e,n+.78,i+.14],s(r+1),s(r)],5467772,"glass"),t.beam(...s(r),...s(r+1),.16,15194558,"stone"),r%2===0&&t.beam(e,n+.79,i+.16,...s(r),.065,15194558);t.box(e,n+1.56,i+.17,.32,.35,.29,15986661,"stone")}function u2(t){ei(t,11495761,"brick"),ao(t),t.roof(0,8.83,0,20.46,5.86,18.21,7433835,"slate",4.81),t.box(0,6.5,9.02,6.89,4.44,1.18,11098945,"brick"),t.box(0,4.14,9.67,6.31,.44,2.72,15194558,"stone"),Xt(t,0,8.92,7.47,7.85,5.73,2.81,15194558);for(let e of Ne){Gt(t,e*8.83,.78,14.06,10045494),Bt(t,e*6.72,8.92,8.96),_t(t,e*2.59,10.47,4.01,.53),ve(t,e*1.42,6.56,9.61);for(let n of[4.94,7.69])for(let i of[2.41,6.45])ve(t,e*n,i,8.5);if(t.near){t.box(e*3.28,6.42,9.62,.46,4.35,.37,15194558,"stone"),t.tree(e*15.41,.15,7.43,6.06,7771462);for(let n of[-5.47,5.47])t.box(e*9.71,4.24,n,.52,.37,2.89,15986661)}}t.near&&t.rail(0,4.35,10.89,6.13,.94,3621200),t.drum(-4.84,.34,13.55,2.55,.42,15194558,"stone"),t.drum(-4.84,.58,13.55,2.27,.11,5880529,"pool"),t.drum(-4.84,1.04,13.55,.62,.83,15986661,"stone",.29)}function f2(t){ei(t,10839376,"brick"),t.roof(0,8.83,0,20.21,5.16,18.24,6120304,"slate",6.71),t.box(0,.195,11.74,30.51,.13,6.27,13945784,"pave");for(let e of Ne){let n=e*10.23;t.box(n,4.32,5.41,3.47,8.64,6.16,11564638,"brick"),t.roof(n,8.64,5.41,4.25,2.49,6.87,5266542,"slate"),t.at(n,0,5.41,Ge*e,()=>{for(let i of[2.41,6.53])ve(t,0,i,1.735)});for(let i of[2.41,6.53])ve(t,n,i,8.5),ve(t,6.43*e,i,8.5),ve(t,3.05*e,i,8.5);_t(t,e*2.01,11.91,8.61,.83),_t(t,e*5.01,11.91,8.61,.88),Gt(t,e*7.94,-3.49,14.41,10901575),Bt(t,e*7.03,9.03,8.74),t.box(e*10.34,.68,14.26,11.81,1.11,1.23,5010236,"leaf"),yi(t,e*15.62,12.64,7.88),t.near&&(t.tree(e*15.49,.17,7.1,5.91),t.box(e*4.25,1.04,14.19,1.34,1.66,1.36,15194558,"stone"),t.drum(e*4.25,2.13,14.19,.61,.71,16766104,"lit"))}Xt(t,0,9.01,7.63,11.73,10.26,4.66,15986661),ve(t,0,6.58,8.5)}function d2(t){ei(t,15196885,"plaster",!0),t.roof(0,8.83,0,20.61,5.15,18.67,5859958,"slate"),Gt(t,1.43,-4.87,13.92,11233101),Xt(t,0,8.96,7.67,8.89,8.46,3.37,15986661);for(let e of Ne){for(let n of[4.33,7.72])for(let i of[2.37,6.45])ve(t,n*e,i,8.5,!0);_t(t,e*1.96,11.05,8.59,.87),_t(t,e*3.82,11.05,8.59,.77),bi(t,e*7.16,10.33,4.78,16180929),t.tree(e*13.84,.12,9.98,6.39),t.near&&(t.box(e*6.09,.18,12.56,8.53,.15,1.56,13352097,"pave",e*-.36),yi(t,e*12.65,12.74,3.17))}t.win(0,6.59,8.5,2.47,2.73,15986661,4745082,3),t.at(9.52,0,-.12,Ge,()=>{if(t.box(0,1.81,.14,1.91,2.99,.25,11114884,"wood"),t.box(0,2.11,.33,1.61,1.71,.15,4745082,"glass"),t.box(0,3.59,1.03,3.95,.19,2.24,5266542,"metal",0,.15),t.box(0,.25,1.97,3.75,.19,3.81,15194558,"stone"),t.near)for(let e of Ne)t.box(1.63*e,1.88,1.94,.18,3.13,.18,15986661),t.at(1.63*e,0,1.97,Ge,()=>t.rail(0,.33,0,3.53,1.01,15986661))})}function p2(t){ei(t,14536115,"stone");let e=8937292;t.roof(0,8.83,0,20.28,5.79,18.14,e,"tile",4.58);for(let n of Ne){for(let i of[3.58,7.07])for(let s of[2.42,6.46])kn(t,n*i,s,8.5);t.box(n*9.79,5.56,1.88,1.73,11.12,2.07,12028531,"brick"),Gt(t,n*9.79,1.88,14.04,11303266),_t(t,n*1.83,11.28,8.67,.81),_t(t,n*4.01,11.28,8.67,.81),bi(t,8.43*n,10.11,6.52,13986393),t.box(n*9.31,.71,14.19,11.37,1.24,1.22,5010236,"leaf"),t.box(n*3.41,1.46,14.18,1.39,2.74,1.34,15194558,"stone"),t.box(n*3.41,2.89,14.18,1.52,.23,1.46,15986661,"stone"),t.near&&(t.ball(n*3.41,3.34,14.18,.86,.86,.86,16768690,"lit"),t.tree(n*13.97,.17,8.54,6.81))}if(t.box(0,.22,10.34,9.58,.12,3.89,15194558,"stone"),t.box(0,8.78,9.63,9.99,.51,5.01,15986661,"stone"),t.roof(0,9.05,6.84,10.93,4.33,10.52,e,"tile",0,Ge),t.face([[-5.26,9.05,12.32],[5.26,9.05,12.32],[0,13.38,12.32]],15194558,"stone"),t.near){for(let n of Ne)t.beam(n*5.26,9.05,12.41,0,13.38,12.41,.26,15986661);t.ball(0,10.36,12.39,1.48,1.47,.28,12825498,"stone")}kn(t,0,6.57,8.5)}function m2(t){ei(t,11562581,"brick"),ao(t),t.roof(0,8.83,0,20.17,4.91,17.88,6186869,"slate",7.58),t.box(0,4.37,-9.32,9.72,8.74,2.79,11888465,"brick"),t.roof(0,8.72,-6.31,10.48,4.17,10.25,5266542,"slate",0,Ge),t.at(0,0,0,Math.PI,()=>{for(let e of[-3.02,0,3.02])for(let n of[2.41,6.52])ve(t,e,n,10.715)});for(let e of Ne){Gt(t,e*8.36,-3.36,13.89,10969935),Bt(t,e*7.12,9.08,8.84);for(let n of[4.38,7.48])for(let i of[2.41,6.46])kn(t,e*n,i,8.5);_t(t,e*2.62,10.42,8.26,.8),t.box(e*2.56,4.23,8.72,.87,8.24,.67,15194558,"stone"),t.near&&(t.tree(e*13.21,.16,6.14,6.01,6718784),t.box(e*6.14,4.29,8.75,5.74,.41,.31,15986661,"stone"))}t.win(0,6.53,8.5,2.43,2.64,15986661,4745082,3),Xt(t,0,8.71,7.37,7.01,7.91,3.63,15986661),t.drum(4.62,.37,13.27,2.71,.46,15194558,"stone"),t.drum(4.62,.63,13.27,2.39,.16,6466225,"pool"),t.drum(4.62,1.31,13.27,.61,1.31,15194558,"stone",.36)}function uc(t,e,n,i,s,r){if(t.box(e,n+.14,i,s,.29,r,3621200,"metal"),t.box(e,n+.31,i,s-.18,.16,r-.18,8296879,"glass"),t.near){for(let o of[-1,0,1])t.box(e,n+.44,i+o*r/4,s,.11,.13,12831436,"metal");t.box(e,n+.44,i,.13,.11,r,12831436,"metal")}}function lo(t,e,n,i){if(t.near){t.drum(e,n+.61,i,.16,1.22,3621200,"metal"),t.drum(e,n+1.22,i,2.01,.16,15194558,"stone");for(let s=0;s<4;s++)t.at(e,n,i,Ge*s,()=>{t.box(0,.35,1.66,.89,.67,.92,7750966,"wood"),t.box(0,.73,1.66,.91,.21,.94,15986661),t.box(0,.94,2.11,.93,1.03,.17,7750966,"wood")})}}function fc(t,e,n,i,s,r){en(t,0,4.26,i,e,n-4.39,s,4478561),Ht(t,0,n,i,e+1.12,s+1.13,r);for(let o of Ne)t.box(o*(e/2+.09),(n+4.21)/2,i,.78,n-4.14,s+1.06,r,"concrete"),t.box(o*(e/2+.09),2.19,8.86,.78,4.17,.81,r,"concrete")}function g2(t){ys(t);let e=8609100,n=6774357;Ht(t,0,4.18,-.56,27.1,19.31,13483174),fc(t,6.41,12.62,-.71,16.23,15986661),uc(t,0,12.89,-.54,2.87,5.26);for(let i of Ne){let s=i*9.16;if(en(t,i*11.14,.21,-.47,3.21,3.89,15.62,6979972),en(t,s,4.4,-3.51,10.51,5.67,11.77,6779250),Ht(t,s,10.14,-3.43,10.88,12.31,n),t.box(i*14.19,5.21,-3.54,.72,10.12,12.08,e,"wood"),t.box(s,5.22,-9.34,10.28,10.04,.46,e,"wood"),t.at(s,0,0,Math.PI,()=>{for(let r of[2.41,7.24])t.win(0,r,9.57,8.73,2.77,3621200,4745082,4)}),t.at(0,0,0,i*Ge,()=>{for(let r of[-.61,3.06,6.85])for(let o of[2.19,6.6])t.win(i*r,o,14.55,2.13,2.86,3621200,4745082,1)}),t.box(s,4.23,5.41,9.09,.47,7.58,15986661,"stone"),!!t.near){t.rail(s,4.47,9.11,8.98,1.26,3621200),t.at(i*13.62,0,5.74,Ge,()=>t.rail(0,4.47,0,6.74,1.26,3621200)),lo(t,s,4.47,5.67),t.box(s,1.13,8.67,4.67,.97,.87,15194558,"stone");for(let r=0;r<5;r++)t.ball(s-1.94+r*.94,1.86,8.67,1.23,.86,1.17,5010236)}}_i(t,-8.67,12.06,12.37,4.61),zi(t,4.55,11.96,4)}function x2(t){ys(t),Ht(t,0,4.21,-.9,28.83,17.94),fc(t,6.24,11.84,-2.22,14.88,3621200),uc(t,0,12.11,1.42,4.54,6.29);for(let e of Ne){let n=e*9.26;if(en(t,e*11.71,.21,-1.02,4.37,3.78,14.83),en(t,n,4.4,-1.53,10.24,4.57,14.69),Ht(t,n,9.08,-1.43,11.79,16.41),t.box(e*14.49,6.75,-4.92,.56,4.62,8.42,15986661,"stone"),t.at(0,0,0,e*Ge,()=>{for(let i of[3.04,6.95])t.win(i*e,6.63,14.77,1.88,3.07,3621200,4745082)}),t.near){t.rail(n,4.49,7.93,10.31,1.18,3621200);for(let i of[-1,0,1])t.box(n+i*2.21,8.42,6.22,.09,1.17,.87,3621200,"metal")}}ch(t,9.26,9.37,.98),_i(t,9.21,11.99,11.78,4.83),_i(t,-5.69,10.98,4.94,2.76),zi(t,-14.19,10.98,3),t.box(0,4.19,8.62,7.62,.35,1.83,3621200,"metal"),t.near&&(t.drum(-13.31,2.31,11.61,.14,4.34,3621200,"metal"),t.drum(-13.31,4.54,11.61,4.21,1.09,12038046,"plain",.22,8),t.hvac(-10.49,9.37,-5.64))}function _2(t){ys(t),Ht(t,0,4.21,-.31,27.46,18.45),fc(t,4.63,12.57,-.31,18.89,15986661);for(let e of Ne){let n=e*8.32;en(t,e*11.14,.21,-.79,3.23,3.92,14.39);let i=e<0?17.61:11.86,s=e<0?-.67:-3.14,r=e<0?10.12:9.89;Ht(t,n,r,s,10.86,i+.51),en(t,n,4.41,s,9.76,r-4.49,i-.56),t.box(e*13.17,(r+4.21)/2,s-1.78,.54,r-4.21,i-3.01,15986661,"stone"),t.near&&(t.at(0,0,0,e*Ge,()=>t.win(e*4.57,7.03,13.44,5.08,3.84,3621200,4745082,3)),t.rail(n,4.5,8.87,10.71,1.26,3621200))}if(Ht(t,8.22,4.54,6.18,11.42,6.92,14143942),t.box(8.13,5.17,8.16,9.01,.83,1.18,15194558,"stone"),t.near){for(let e=0;e<10;e++)t.ball(4.09+e*.91,5.76,8.16,1.42,1.05,1.36,e%2?5010236:9218653);t.at(13.71,0,6.16,Ge,()=>t.rail(0,4.86,0,6.64,1.22,3621200)),t.hvac(0,12.84,-6.49,.88),lo(t,-11.78,.21,11.71),t.drum(-11.78,2.21,11.71,.13,4.14,3621200,"metal"),t.drum(-11.78,4.38,11.71,5.49,1.12,15986661,"plain",.17,10)}_i(t,9.72,11.99,12.99,4.67),zi(t,-7.76,11.84,3)}function b2(t){ei(t,14342094,"wood"),co(t,19.98,17.97,8.76,4.71,2.64,5594992),t.roof(0,13.54,0,14.64,1.78,12.52,5266542,"slate");for(let e of Ne){t.box(e*11.46,2.07,3.51,3.92,4.14,10.11,12564651,"stone"),t.roof(e*11.42,4.12,3.51,4.87,1.53,10.97,6713729,"slate"),t.at(0,0,0,e*Ge,()=>{for(let n of[-.03,3.53,6.78])t.win(-e*n,2.19,13.42,2.82,2.81,15986661,4745082,3)}),t.win(e*11.46,2.19,8.565,2.86,2.83,15986661,4745082,3),t.box(e*6.69,4.18,9.64,6.13,.42,2.91,15986661,"wood");for(let n of[4.57,8.58])t.box(e*n,2.1,10.74,.41,3.88,.41,15986661,"wood");for(let n of[5.06,8.07])for(let i of[2.4,6.63])ve(t,n*e,i,8.5);_t(t,2.54*e,11.19,4.21,.61),Gt(t,e*8.79,-4.06,15.32,12890774),bi(t,e*9.21,12.78,10.13,15192778),t.near&&t.rail(e*6.57,4.39,10.99,6.16,1.19,15986661)}if(t.box(0,4.19,9.87,7.21,.44,3.92,15986661,"stone"),t.box(0,7.36,8.94,6.72,5.91,1.39,14933457,"wood"),t.roof(0,10.27,8.44,7.46,3.45,3.56,5594992,"slate"),Xt(t,0,10.54,7.96,4.83,4.33,2.71,15194558),kn(t,0,8.46,9.635),t.win(0,5.71,9.635,2.09,2.07,15986661,4745082,2),t.near){t.rail(0,4.43,11.76,7.07,1.22,15986661);for(let e of Ne)t.box(e*2.63,7.09,9.66,.49,5.59,.54,15986661,"wood")}}function hc(t,e,n,i){if(t.drum(e,i/2,n,.53,i,8410944,"wood",.32,8),!t.near){t.ball(e,i,n,4.82,2.11,4.71,5010236);return}for(let s=0;s<11;s++)t.at(e,i,n,s*2.39,()=>{let r=s%2?6981441:5600824,o=s%3?2.89:2.12,a=s%3?-.84:-1.59,c=[0,0,0],l=[0,a,o],u=[-.52,.31,1.46],h=[.52,.31,1.46],f=[0,.59,1.43];for(let[d,g]of[[c,u],[u,l],[l,h],[h,c]])t.face([d,g,f],r,"leaf"),t.face([f,g,d],r,"leaf")})}function y2(t){dn(t),pn(t,14203026,"plaster"),t.box(0,6.5,0,2*9.52,4.6,2*8.5,14203026,"plaster"),bs(t,2,!0),t.roof(0,8.8,0,20.48,3.77,18.57,12543811,"tile",5.84),t.box(-12.11,4.4,-1.09,5.19,8.8,14.23,15255198,"plaster"),t.roof(-11.49,8.8,-1.09,7.58,2.88,15.47,12543811,"tile"),t.at(0,0,0,-Ge,()=>{for(let i of[-5.64,-1.17,3.28])for(let s of[2.23,6.56])ve(t,i,s,14.705)}),t.box(-12.88,2.15,9.03,6.66,4.3,6.44,14203026,"plaster"),t.roof(-12.88,4.29,9.03,7.51,2.41,7.39,12543811,"tile"),t.box(6.76,4.42,9.13,5.54,8.76,2.11,14203026,"plaster"),t.roof(6.58,8.8,7.66,6.84,2.99,6.83,12543811,"tile");for(let[i,s]of[[-12.88,12.25],[-5.95,8.5]])if(t.box(i,1.92,s+.09,5.31,3.52,.23,7750966,"wood"),t.box(i,1.92,s+.23,.15,3.52,.09,3621200,"metal"),t.near)for(let r of[.66,3.17])t.box(i,r,s+.23,5.28,.17,.12,3621200,"metal");kn(t,6.74,2.41,10.19),kn(t,6.74,6.58,10.19);for(let i of[-12.12,-7.42,-4.03,.29,2.84])ve(t,i,6.47,i<-10?6.025:8.5);t.box(0,.2,11.52,29.61,.12,6.83,14075048,"pave"),Gt(t,5.46,-3.59,13.72,14863012),hc(t,15.81,-.48,7.82),hc(t,-16.41,-7.98,7.04),_s(t,13.12,11.96),bi(t,7.51,12.51,5.94,15176029)}function v2(t){ei(t,15392713,"stone"),ao(t),t.roof(0,8.83,0,20.48,5.3,18.36,6516867,"slate",5.53),t.box(0,4.27,-9.34,7.91,8.54,2.67,15194310,"stone"),t.roof(0,8.54,-7.46,8.18,3.88,8.62,6516867,"slate",0,Ge),t.at(0,0,0,Math.PI,()=>{for(let e of[-2.27,2.27])for(let n of[2.4,6.46])ve(t,e,n,10.675)});for(let e of Ne){for(let n of[3.69,7.41])for(let i of[2.41,6.61])ve(t,n*e,i,8.5);t.box(e*9.79,5.82,-1.32,1.37,11.64,1.83,11637113,"brick"),Gt(t,e*9.79,-1.32,14.19,12884351),Bt(t,e*6.85,8.89,8.93),_t(t,e*1.84,11.18,8.51,.68),_t(t,e*4.63,11.18,8.51,.81),bi(t,e*11.27,9.01,4.94,15199192),t.tree(e*12.13,.18,-7.73,7.38,8824408),t.near&&t.rail(e*3.23,.29,11.28,2.64,.77,15194558)}t.box(0,4.18,9.11,6.52,.22,1.32,15194558,"stone"),t.win(0,6.52,8.5,2.31,2.97,15986661,4745082,3),Xt(t,0,8.95,6.69,10.74,10.73,4.66,15194558),t.box(-2.87,.44,13.31,1.45,.55,1.23,11771773,"stone"),t.ball(-2.87,1.19,13.31,1.42,1.32,1.43,5010236)}function M2(t){dn(t);let e=14859404,n=12215873;pn(t,e,"plaster"),t.box(0,6.57,0,9.52*2,4.74,8.5*2,e,"plaster"),t.roof(0,8.94,0,20.61,4.12,18.48,n,"tile",5.87),t.box(0,4.11,9.48,18.89,.41,2.46,15389617,"stone"),oo(t,8.94,5,10.23);for(let i of[-7.19,-3.58,0,3.58,7.19])i&&t.win(i,2.31,8.5,2.06,2.94,7750966,4745082,2),ve(t,i,6.69,8.5,!0),t.at(0,0,0,Math.PI,()=>{for(let s of[2.41,6.57])ve(t,i,s,8.5)});for(let i of Ne){let s=12.46*i;t.box(s,4.42,-.24,5.88,8.84,16.53,15125145,"plaster"),t.roof(s,8.83,-.24,17.88,3.36,7.31,n,"tile",3.28,Ge),t.box(s,2.17,9.98,5.88,4.34,4.18,e,"plaster"),t.roof(s,4.33,9.93,6.81,2.06,5.34,n,"tile"),kn(t,s,2.43,12.07),t.win(s,7.34,8.03,2.79,1.99,7750966,4745082,3),t.at(0,0,0,i*Ge,()=>{for(let r of[-5.47,-.16,5.38])for(let o of[2.38,6.71])ve(t,r,o,15.4)}),t.at(s,0,0,Math.PI,()=>{for(let r of[2.41,6.58])ve(t,0,r,8.505)}),t.box(i*10.21,.94,14.33,14.96,1.71,.76,13938054,"stone"),t.box(i*10.21,1.91,14.33,14.98,.23,.83,n,"tile"),t.box(i*2.61,1.63,14.33,.92,3.08,1.07,15454123,"stone"),t.near&&(t.ball(i*2.61,3.47,14.33,.62,.68,.62,16766108,"lit"),t.rail(4.41*i,4.33,10.57,8.78,1.12,3621200))}t.box(0,.195,11.46,19.01,.12,5.71,13806465,"pave"),_s(t,6.11,11.92),lo(t,-5.81,.26,11.71),hc(t,16.54,-7.19,8.31),hc(t,-16.41,3.12,7.24)}function S2(t){ys(t),Ht(t,0,4.24,-.71,27.01,17.86),fc(t,6.61,12.47,-2.61,12.99,5788498);for(let e of Ne){let n=e*9.26;if(en(t,e*11.18,.24,-.37,3.34,3.93,14.12),en(t,n,4.42,-.36,10.31,4.31,13.18,7967645),Ht(t,n,8.89,-.34,11.31,16.66),t.box(n,4.27,7.85,11.49,.47,3.18,15986661,"concrete"),t.box(e*13.44,2.18,.01,1.68,4.13,14.71,11511967,"stone"),t.at(0,0,0,Ge*e,()=>{t.win(0,2.28,14.28,6.13,2.23,3621200,4745082,3),t.near&&t.rail(0,4.54,14.34,13.13,1.23,3621200)}),t.near){t.rail(n,4.54,9.31,11.18,1.21,12097367);for(let i=0;i<7;i++)t.box(e*13.49,6.52,-5.71+i*.29,2.07,4.37,.1,7750966,"wood")}}t.hvac(-9.24,9.16,-5.24,.98),uc(t,8.69,9.16,-1.14,3.46,3.43),t.box(0,4.29,7.01,7.11,.33,4.78,11902076,"wood"),t.near&&(lo(t,0,4.51,6.71),t.rail(0,4.53,9.31,7.12,1.21,3621200),t.drum(-13.56,1.95,11.43,.14,3.57,3621200,"metal"),t.drum(-13.56,3.78,11.43,4.93,1.09,15069949,"plain",.13,8)),t.box(-11.43,.23,12.11,10.18,.16,5.27,10054729,"wood"),_i(t,9.85,12.03,12.72,4.69),zi(t,-11.71,12.33,4)}function w2(t){ei(t,15263197,"stone"),ao(t),t.roof(0,8.83,0,20.44,5.74,18.38,6516347,"slate",7.79),t.roof(0,8.86,-.96,20.26,5.76,13.22,6583172,"slate",0,Ge),t.box(0,4.37,-9.55,11.75,8.74,2.12,14210249,"stone"),t.at(0,0,0,Math.PI,()=>{for(let e of[-3.61,0,3.61])for(let n of[2.41,6.5])ve(t,e,n,10.61)});for(let e of Ne){_t(t,e*1.81,11.84,8.38,.77),_t(t,e*4.45,11.84,8.38,.75),_t(t,e*6.66,11.84,8.38,.71);for(let n of[3.37,7.55])for(let i of[2.42,6.49])ve(t,e*n,i,8.5);Bt(t,7.88*e,8.89,8.88),t.near&&(t.at(0,0,0,Ge*e,()=>{for(let n of[-4.18,0,4.18])Bt(t,n,8.99,9.98)}),t.box(e*6.66,8.53,10.58,1.56,.57,4.26,15194558,"stone"),t.tree(e*14.38,.18,5.93,6.47,6982211))}t.win(0,6.34,8.5,2.39,3.06,15986661,4745082,3),t.box(0,8.57,10.43,14.91,.61,4.49,15986661,"stone"),Xt(t,0,8.98,10.14,11.04,5.26,4.98,15986661),bi(t,-5.71,13.53,5.31,12671567)}function E2(t){ei(t,15261901,"stone"),co(t,20.34,18.28,8.81,4.67,2.98,6582398),uc(t,0,13.64,-2.08,7.38,3.12);for(let e of Ne){t.box(e*10.67,4.38,1.11,2.28,8.71,9.07,14143418,"stone"),t.roof(e*10.46,8.71,1.08,4.43,2.11,9.87,5266542,"slate"),t.at(0,0,0,Ge*e,()=>{for(let n of[-3.33,1.16])kn(t,n*e,2.41,11.81),ve(t,n*e,6.41,11.81)}),Gt(t,e*8.17,-4.13,14.19,12029284),_t(t,e*2.03,11.62,8.46,.74),_t(t,e*5.13,11.62,8.46,.82);for(let n of[3.71,7.46])kn(t,n*e,2.33,8.5),ve(t,n*e,6.39,8.5);bi(t,9.57*e,10.46,6.73,15848854),t.box(11.93*e,.16,13.35,7.48,.11,2.52,13352878,"pave"),t.near&&(t.drum(e*6.48,1.89,13.62,.18,3.37,3621200,"metal"),t.box(e*6.48,3.79,13.62,.56,.79,.56,16768413,"lit"),t.roof(e*6.48,4.19,13.62,.91,.46,.91,3621200,"metal"))}t.box(0,.198,11.58,16.71,.13,6.57,14274493,"pave"),Xt(t,0,8.94,7.89,12.08,9.37,4.64,15986661),t.win(0,6.46,8.5,2.68,3.09,15986661,4745082,3)}function T2(t){ei(t,15126444,"stone"),co(t,20.06,17.89,8.81,5.11,2.41,4344929),t.box(0,8.62,8.88,7.22,8.86,1.11,15194558,"stone"),t.box(0,4.24,9.81,7.45,.44,3.63,15986661,"stone"),t.win(0,6.59,9.44,2.81,3.41,15194558,4745082,3),kn(t,0,10.81,9.44),Xt(t,0,13.12,7.87,7.61,4.21,2.74,15194558);for(let e of Ne){lh(t,9.89*e,8.22,4.33,10.82,5.11),_t(t,2.78*e,10.98,4.08,.74),Gt(t,8.39*e,-3.71,14.98,10904644);for(let n of[2.42,6.44])ve(t,5.47*e,n,8.5);t.box(e*3.52,8.74,9.42,.61,8.84,.74,15986661,"stone"),t.box(e*3.52,13.33,9.42,.97,.44,.99,15194558,"stone"),bi(t,9.98*e,12.19,8.17,13939387),t.near&&(t.ball(e*3.52,13.83,9.42,.73,.81,.73,12097367,"metal"),t.rail(e*2.29,4.46,11.59,2.82,.97,3621200),t.hvac(e*4.92,14.08,-3.21,.87))}t.at(13.77,0,-.62,0,()=>{for(let e of[-2.79,2.79])for(let n of[-3.09,3.09])t.box(e,1.97,n,.17,3.91,.17,15194558,"wood");t.roof(0,3.88,0,6.77,3.76,7.62,15986661,"plain"),lo(t,0,.19,0)}),t.near&&(t.tree(-13.34,.18,4.89,7.23),t.at(-12.93,0,-2.16,Ge,()=>bi(t,0,0,6.43,12090485)))}var If={"mansion:0:0":e2,"mansion:0:2":n2,"mansion:0:3":t=>Rf(t,!0),"mansion:0:4":t=>Rf(t,!1),"mansion:1:0":u2,"mansion:1:1":g2,"mansion:1:2":i2,"mansion:1:3":t2,"mansion:1:4":f2,"mansion:2:0":b2,"mansion:2:1":x2,"mansion:2:2":o2,"mansion:2:3":d2,"mansion:2:4":c2,"mansion:3:0":p2,"mansion:3:1":_2,"mansion:3:2":m2,"mansion:3:3":y2,"mansion:3:4":a2,"mansion:4:0":v2,"mansion:4:1":M2,"mansion:4:2":s2,"mansion:4:3":S2,"mansion:4:4":kg,"mansion:5:0":l2,"mansion:5:1":w2,"mansion:5:2":E2,"mansion:5:3":h2,"mansion:5:4":T2,"normal:mansion":r2};var fe=[-1,1],nt=Math.PI/2,A2={H:"0006 4046 0343",P:"06003041423303",U:"000516364540",F:"060040 0333",W:"0016233640",D:"06003041453606",A:"062046 1333",C:"4130100105163645",E:"40000646 0333",G:"4010010516464323",K:"0006 400346",L:"000646",M:"0600234046",N:"06004640",O:"103041453616050110",R:"06003041423303 2346",S:"40100102133344453606",T:"0040 2026",V:"002640",Y:"002340 2326",I:"0040 2026 0646"};function mn(t,e,n,i,s,r){if(!t.near)return;let o=e.length*6-2,a=s/o;for(let c=0;c<e.length;c++)for(let l of A2[e[c]].split(" ")){let u=f=>(6*c+Number(l[f])-o/2)*a*(t.mirrored?-1:1),h=f=>n+(3-Number(l[f+1]))*a;for(let f=2;f<l.length;f+=2)t.beam(u(f-2),h(f-2),i,u(f),h(f),i,a*.86,r,"lit")}}function qt(t,e=11906979){t.box(0,.048,.25,19.65,.096,19.38,e,"pave")}function Wt(t,e,n,i,s,r=4218469){let{box:o,near:a,open:c}=t;for(let l of fe)o(7.5*l,e/2,0,.2,e,12,n,i),o(7.44*l,e/2,6,.32,e,.33,s,i);o(0,e/2,-6.1,15.2,e,.2,n,i),o(0,(e+3.16)/2,5.94,14.8,e-3.16,.28,n,i),o(0,e-.14,0,14.96,.28,12,n,i),!c&&(o(0,.178,0,14.8,.2,12,s,"pave"),pc(t,s,r))}function pc(t,e,n){let{box:i,near:s}=t;i(0,2.83,6.05,2.76,.68,.25,e,"metal");for(let r of fe)i(.605*r,1.48,6,1.21,2.58,.08,n,"glass"),i(1.33*r,1.57,6.05,.16,3.14,.3,e,"metal"),s&&(i(.22*r,1.44,6.15,.06,.63,.16,12224837,"metal"),i(.625*r,.33,6.06,1.23,.23,.11,e,"metal"));i(0,1.52,6.07,.08,2.83,.11,e,"metal"),i(0,.16,6.36,2.89,.14,.78,9214365,"stone"),s&&i(0,2.95,6.21,2.19,.08,.11,16772548,"lit")}function gn(t,e,n,i,s,r=!1){let{box:o,near:a}=t;if(o(0,.36,0,e,.72,.29,i),o(0,(n+.59)/2,r?-.34:-.07,e,n-.55,.09,s,"glass"),!!a){for(let c of fe)o((e/2-.08)*c,n/2,-.09,.18,n,.57,i,"metal"),o(0,c<0?.7:n,-.08,e,.14,.58,i,"metal");r||o(0,(n+.7)/2,.065,.085,n-.7,.14,i,"metal"),o(0,n-.3,.04,e-.25,.085,.1,i,"metal"),o(0,n-.11,-.23,e-.52,.044,.07,16772548,"lit")}}function cn(t,e,n=4346971){t.near&&t.at(0,0,-6.2,Math.PI,()=>{t.box(-2.2,1.56,.059,2.41,3.08,.14,e,"metal"),t.box(-2.2,1.54,.15,2.1,2.84,.09,9214365,"metal"),t.box(-1.43,1.52,.23,.3,.075,.14,2370611),t.win(3.2,2.53,0,3.9,1.35,e,n),t.box(-2.2,3.26,.23,1.38,.11,.38,16772548,"lit");for(let i of fe)t.box(i*6.92,2.23,.08,.12,4.45,.2,9214365,"metal")})}function hh(t,e,n){t.near&&t.at(e,0,n,-.23,()=>{let{box:i}=t;for(let s of fe)i(0,1.23,s*.24,1.59,2.37,.1,7422258,"wood",0,-.2*s);i(0,1.35,.29,1.38,1.81,.08,2373431,"plain",0,-.2);for(let s=0;s<6;s++)i(s?-.08:0,2-s*.23,.21+s*.047,s?1-.22*(s%3):.74,s?.04:.12,.04,16772548)})}function R2(t){let{box:e,at:n,near:i}=t,s=3757865,r=10844488,o=12817760;qt(t,11248015),Wt(t,6.04,r,"wood",7422258),cn(t,7422258);for(let l of fe)t.open||n(4.4*l,0,6.03,0,()=>gn(t,5.94,3.37,7422258,3225386)),n(l*7.61,0,0,l*nt,()=>{i&&(t.win(0,2.3,.01,10.83,2.15,7422258,3291173,5),e(0,4.99,.15,8.23,1.32,.19,s),mn(t,"MARKET",5,.28,5.45,16772548)),a(10.96,1.78),c(0,.91,9.83)}),n(l*4.44,0,6.05,0,()=>{a(5.96,2.31),c(0,1.02,4.96)});function a(l,u){if(e(0,3.78,u*.455,l,.16,u,o,"wood",0,.39),!!i){for(let h=0;h<l*1.35;h++)e(-l/2+(h+.5)*(l/Math.ceil(l*1.35)),3.87,u*.455,.073,.045,u,r,"wood",0,.39);for(let h of fe)t.beam(h*(l/2-.2),2.46,0,h*(l/2-.2),3.29,u*.8,.11,7422258,"wood")}}function c(l,u,h){if(e(l,.76,u,h,1.31,1.61,r,"wood"),!i)return e(l,1.54,u,h-.2,.28,1.48,s,"leaf");for(let d of[.36,.86,1.34])e(l,d,u+.79,h+.04,.34,.12,o,"wood");let f=Math.round(h/2.5);for(let d=0;d<f;d++){let g=l-h/2+h/f*(d+.5),x=[7971366,12336160,15509802,5140530][d];e(g,1.57,u,h/f-.16,.25,1.65,x,"leaf",0,.18);for(let p=0;p<15;p++)t.ball(g+(p%5-2)*.431,1.77-.1*Math.floor(p/5),u-.53+Math.floor(p/5)*.51,.46,.45,.47,x,"leaf");e(g,1.25,u+.88,.61,.32,.07,16772548)}for(let d=0;d<=f;d++)e(l-h/2+h*d/f,1.54,u,.13,.57,1.89,o,"wood",0,.18)}e(0,5.05,6.19,11.6,1.57,.33,s),mn(t,"MARKET",5.06,6.39,6.65,16772548),e(0,6.11,0,15.94,.24,12.79,o,"wood");for(let l of fe)e(7.36*l,3.06,6.18,.43,6.12,.43,o,"wood");for(let[l,u,h,f]of[[-3.72,-2.96,6.32,4.73],[-3.72,2.96,6.32,4.73],[3.72,0,6.32,10.65]]){e(l,6.63,u,h,.91,f,r,"wood"),e(l,7.09,u,h-.39,.14,f-.4,5718831,"wood");for(let d of[-1,0,1]){let g=d===0?7509301:u>0?4355123:4548396;if(!i)e(l+d*1.91,7.35,u,1.41,.67,f-.54,g,"leaf");else for(let x=0;x<Math.floor(f/.79);x++)t.ball(l+d*1.91+.13*Math.cos(x),7.39,u+(x-(Math.floor(f/.79)-1)/2)*.79,1.52,.96+.33*Math.sin(x),1.26,g,"leaf")}}if(i)for(let l of fe){t.drum(7.32*l,.94,7.88,1.42,1.71,r,"wood",1.54);for(let u of[.39,1.35,1.77])t.drum(7.32*l,u,7.88,1.59,.1,2370611,"metal")}}function C2(t){let{box:e,near:n,drum:i,at:s,beam:r}=t,o=4624276,a=15182907,c=12146232;qt(t),Wt(t,6.73,a,"plaster",c),cn(t,o);for(let u of fe){if(t.open||s(u*4.38,0,6.04,0,()=>gn(t,5.93,3.69,o,4733233)),e(u*4.42,.65,6.18,5.85,1.29,.41,o,"plaster"),e(u*4.42,1.42,6.68,6.15,.19,1.47,15128250,"stone"),e(7.61*u,.68,0,.13,1.32,12,o,"plaster"),n&&u>0){t.drum(8.61,.91,-4.01,1.76,1.66,5467526,"metal"),t.drum(8.61,1.83,-4.01,1.86,.28,7440287,"metal"),t.drum(8.62,.68,4.39,.87,1.18,c,"stone",1.32);for(let h=0;h<7;h++)t.ball(8.62+.49*Math.cos(h),1.42+.32*Math.sin(h),4.39+.49*Math.sin(h),.59,.93,.53,5797424,"leaf")}s(u*7.62,0,0,u*nt,()=>{if(e(.29,1.94,.07,2.2,3.74,.16,c,"wood"),!!n){e(1.09,1.85,.19,.11,.44,.12,12224837,"metal"),t.win(-3.5,2.8,0,1.71,1.71,o,4748423,2),e(3.54,2.99,.11,2.19,3.17,.17,16772548);for(let h=0;h<7;h++)e(3.54,4.16-.37*h,.24,h?1.59:1.13,h?.07:.21,.08,c)}});for(let h of[0,1]){let f=u*(2.88+h*2.71);if(i(f,1.15,8.35,1.19,.19,13530172,"wood"),!n)i(f,.58,8.35,.21,1,2370611,"metal");else for(let d of fe)for(let g of fe)r(f+d*.42,.14,8.35+g*.42,f+d*.27,1.1,8.35+g*.27,.086,2370611,"metal");n&&(i(f+.55,1.81,6.64,.23,.63,h?10303528:a),i(f+.55,2.15,6.64,.12,.16,16772548))}}for(let u of fe)e(u*7.54,7.02,0,.4,.71,12.56,c,"plaster"),e(0,7.02,u*6.16,15.13,.71,.39,c,"plaster");e(0,6.78,0,15.1,.14,12.33,11247504,"pave"),t.hvac(4.81,6.85,-3.49);let l=n?23:9;for(let u=0;u<l;u++){let h=(2*u+1)/l-1,f=3.7*Math.sqrt(1-h*h),d=4.15*h;for(let g of fe)e(d,6.88+f/2,3.31+g*(.71+f*.054),8.32/l,f,.32,15977313,"plaster",0,g*.108);if(n)for(let g of fe)t.ball(d,6.89+f+.08*Math.sin(6*u+g),3.31+g*.39,.57,.69,.98,[c,6721826,16772548,4683040][(u+g+1)%4],"leaf")}for(let u=0;u<17;u++){let h=[6729127,16772548,c,a][u%4];e((u-8)*.81,4.6,7.06,.808,.13,2.52,h,"plain",0,.36),n&&e((u-8)*.81,4.04,8.21,.807,.37,.1,h)}if(n){mn(t,"TACOS",5.98,6.16,4.73,7812910);for(let u of fe)for(let h of fe){let f=8.94*u,d=9.27*h;i(f,4.52,d,.13,9,7422258,"wood");let g=f,x=d,p=8.97;for(let m=1;m<=12;m++){let S=m/12,w=8.97-5.3*S*(1-S),_=u*h>0?f*(1-2*S):f,E=u*h>0?d:d*(1-2*S);r(g,p,x,_,w,E,.045,2370611),m<12&&t.ball(_,w-.16,E,.23,.35,.23,16767880,"lit"),g=_,p=w,x=E}}}}function I2(t){let{box:e,at:n,roof:i,near:s,win:r}=t,o=11182478,a=14141865,c=5462884,l=6113592;qt(t,9538175),Wt(t,6.05,o,"stone",l,7815212),cn(t,l),i(0,5.94,0,13.35,4.93,16.4,c,"slate",0,nt);for(let u of fe)if(n(0,0,6.68*u,u<0?Math.PI:0,()=>{if(t.face([[-8.17,5.94,.03],[8.17,5.94,.03],[0,10.83,.03]],o,"stone"),e(0,5.93,.02,15.58,.22,.21,a,"stone"),r(0,7.59,.08,2.45,1.21,l,8674620,3),s)for(let h of fe)t.beam(0,10.77,.05,h*8.15,5.89,.05,.26,c,"slate"),t.beam(0,10.36,.12,h*7.52,5.87,.12,.23,a,"stone")}),n(u*7.6,0,0,u*nt,()=>{for(let h of u<0?[-2.87,2.87]:[2.91])r(h,3.08,.02,3.47,3.22,l,9854005,3)}),t.open||n(4.44*u,0,6.02,0,()=>gn(t,5.92,3.18,l,7157533,!0)),e(6.88*u,2.54,6.19,1.34,5.08,.78,o,"stone"),e(3.92*u,1.36,6.42,4.82,2.66,.7,o,"stone"),e(3.92*u,2.73,6.6,4.99,.27,1.31,a,"stone"),!!s){for(let h=0;h<7;h++){let f=u*(1.97+h*.6);e(f,3.28,6.16,.63,1.51,1,4991005,"wood"),t.ball(f,3.23,6.8,.61,.57,.81,14193725,"plaster"),t.ball(f,3.68,6.7,.61,.52,.68,15184986,"plaster")}for(let h of[1.71,6.19])e(h*u,3.14,6.41,.61,2.54,.77,a,"stone"),e(h*u,4.31,6.47,.83,.4,.94,a,"stone")}for(let u=-9;u<=9;u++){let h=u*Math.PI/19;e(6.66*Math.sin(h),4.13+1.91*Math.cos(h),6.47,.51+.59*Math.cos(h),u?.72:1,.97,u%2?a:12826782,"stone",0,0,-.53*h)}e(8.67,3.59,2.82,2.54,.23,6.28,c,"slate",0,0,-.45),e(8.48,.29,2.81,1.77,.39,5.8,l,"wood");for(let u of[.11,5.51])e(9.27,1.56,u,.24,3.07,.24,l,"wood");if(s){for(let u=0;u<5;u++)for(let h=0;h<10;h++){let f=.53+h*.49+.18*(u%2);e(8.41,.67+u*.43,f,1.52+.22*Math.sin(h+u),.42,.47,(h+u)%3?9792322:11832414,"wood",0,.39*u)}for(let u of[.11,5.51])t.beam(9.27,1.94,u,7.61,3.56,u,.13,l,"wood")}else e(8.42,1.36,2.81,1.39,2.21,5.41,9857332,"wood");if(e(5.41,5.68,-3.69,2.23,11.36,2.36,o,"stone"),e(5.41,11.44,-3.69,2.67,.46,2.78,a,"stone"),e(5.41,11.68,-3.69,1.83,.09,1.96,2370611),!!s){for(let u=0;u<5;u++)e(0,7.11+u*.224,6.97,2.28,.115,.16,7422258,"wood");e(5.21,.71,8.38,4.18,1.26,1.79,9591093,"wood");for(let u=0;u<10;u++){let h=3.52+u%5*.81;e(h,1.51+.31*Math.floor(u/5),8.32,.62,.29,1.36,15182931,"plaster",0,.28);for(let f=0;f<3;f++)e(h,1.8+.31*Math.floor(u/5)-f*.1,8+f*.32,.4,.05,.08,16177304,"plain",.28)}for(let u of[.27,.79,1.3])e(5.21,u,9.31,4.33,.29,.11,7422258,"wood");hh(t,-5.76,8.62)}}function P2(t){let{box:e,at:n,near:i}=t,s=2369073,r=4444159,o=1316899;qt(t,6711153),Wt(t,7.99,s,"metal",o,2704242),cn(t,s,3228786),e(0,8.07,0,14.84,.19,11.74,3685446,"pave"),t.hvac(-4.46,8.17,-3.74,1.36);for(let a=0;a<4;a++)n(0,0,0,a*nt,()=>{let c=a%2?7.62:6.17,l=a%2?12.77:15.72;if(e(0,6.92,c,l,2.91,.71,s,"metal"),e(0,5.38,c,l,.19,.74,o,"metal"),i)for(let u=.19;u<l;u+=.35)e(u-l/2,6.93,c+.37,.1,2.73,.13,3816262,"metal");if(a===0?mn(t,"NEON",6.95,c+.52,7.6,r):a%2&&e(0,6.82,c+.45,l-.76,.23,.13,r,"lit"),!(!a||a===2)){e(-3,2.83,c+.1,5.22,4.97,.35,o,"metal"),e(-3,2.94,c+.31,4.57,4.31,.11,3228017,"glass");for(let u of fe)e(-3+u*2.35,2.91,c+.36,.08,4.45,.08,r,"lit");if(i)for(let u=0;u<12;u++)e(.49+.43*u,2.78,c,.13,5.17,.15,o,"metal")}});for(let a of fe)n(a*4.39,0,6.43,0,()=>{if(!t.open&&(gn(t,5.93,5.31,o,3161957,!0),i))for(let c=0;c<3;c++){let l=(c-1)*1.58;e(l,1.25,-.07,1.36,1.29,.48,4278112,"metal"),e(l,2.32,-.1,.93,.69,.16,2370611),e(l,2.32,.01,.86,.61,.08,c%2?9517701:3435695,"lit"),e(l,1.93,-.06,1.04,.08,.46,9214365,"metal")}for(let c of[.81,5.09])e(0,c,.21,5.63,.087,.13,r,"lit");for(let c of fe)e(2.81*c,2.95,.21,.09,4.36,.13,r,"lit")}),e(a*7.33,2.7,6.29,.74,5.34,.86,o,"metal")}function dc(t,e,n,i){if(t.box(n,.58,i,e,.94,1.14,9855815,"wood"),t.box(n,1.07,i,e+.16,.16,1.22,12030051,"wood"),!t.near)return t.box(n,1.43,i,e,.66,1.13,5407286,"leaf");for(let s=0;s<e;s++){t.ball(n+s-(e-1)/2,1.39,i,1.21,1.04,1.19,s%2?6853188:4157740,"leaf");for(let r=0;r<3;r++)t.ball(n+s-(e-1)/2+.34*Math.cos(2*r),1.86+.25*Math.sin(s+r),i+.39*Math.sin(2*r),.33,.39,.39,[15246645,16772548,11948890][(r+s)%3],"leaf")}}function D2(t){let{box:e,beam:n,at:i,near:s}=t,r=4275769,o=8230281;qt(t,11445140),Wt(t,6.46,o,"glass",r,5401953),t.roof(0,6.45,0,15.34,4.34,12.56,9546673,"glass",0),e(0,10.86,0,15.77,.21,.23,r,"metal");for(let a of fe){i(0,0,a*6.14,a<0?Math.PI:0,()=>{a<0&&e(0,3.3,.11,14.98,6.34,.11,o,"glass");for(let l of fe)a>0&&!t.open&&e(l*4.38,3.52,-.11,5.92,5.88,.18,4284497,"glass"),e(l*4.5,.47,.14,5.98,.83,.36,6703671,"brick"),e(l*1.41,3.27,.24,.17,6.48,.24,r,"metal");for(let l of[3.31,6.42])e(0,l,.22,15.64,.22,.28,r,"metal");for(let l=-2;l<=2;l++)l===0&&a>0||e(l*3+.01,3.26,.21,.14,6.47,.19,r,"metal")}),i(7.71*a,0,0,nt*a,()=>{e(0,3.19,0,12.64,.19,.23,r,"metal"),e(0,.43,-.04,12.46,.74,.41,6703671,"brick");for(let l=-3;l<=3;l++){let u=10.89-1.42*Math.abs(l);e(l*2.08,u/2,.01,.19,u,.19,r,"metal")}for(let l of fe)n(0,6.47,0,l*3.06,8.74,0,.12,r,"metal");s&&dc(t,8,0,1.11)});let c=s?8:4;for(let l=0;l<=c;l++){let u=(l/c-.5)*15.41;n(u,10.88,0,u,6.46,a*6.37,.19,r,"metal")}if(s)for(let l of[.33,.67])e(0,10.86-4.39*l,a*6.34*l,15.52,.11,.13,r,"metal");dc(t,5,a*4.68,7.73)}if(s)for(let a of fe)t.tree(a*8.06,.12,-6.79,4.17,5470018),t.tree(a*6.18,.12,7.71,4.7,4749880)}function vs(t,e,n,i){t.box(0,e,0,15.26,.17,12.52,i,"pave");for(let s of fe)t.box(0,e+.34,6.21*s,15.64,.79,.37,n,"metal"),t.box(7.64*s,e+.34,0,.37,.79,12.11,n,"metal");t.hvac(4.41,e+.09,-3.58),t.near&&(t.box(.31,e+.17,-3.69,6.45,.18,.21,9214365,"metal"),t.box(-2.87,e+.17,-4.76,.21,.18,2.28,9214365,"metal"))}function L2(t){let{box:e,at:n,near:i}=t,s=12884820,r=3748143,o=15978114;qt(t,13484202),Wt(t,7.79,r,"stone",s,5654328),cn(t,s),vs(t,7.77,s,5460308);for(let a=0;a<4;a++)n(0,0,0,a*nt,()=>{let c=a%2?7.7:6.25,l=a%2?12.81:15.74;if(e(0,7.77,c,l+.53,.25,.79,o,"metal"),e(0,6.55,c,l,.29,.45,s,"metal"),a===2)return;if(i){e(0,7.08,c,l,.95,.25,r,"stone"),mn(t,"GEMS",7.09,c+.19,2.84,o);for(let h=0;h<16;h++)for(let f of fe)e(f*(2.03+(l/2-2.31)*h/15),7.08,c+.18,.16,h%2?.27:.45,.19,s,"metal",0,0,.71)}for(let h of fe){let f=h*(l/2-.56);e(f,3.31,c+.11,.65,6.47,.76,r,"stone");for(let d of[.48,6.07])e(f,d,c+.11,1.03,.64,.99,s,"metal");if(i){for(let d of[.94,5.61])e(f,d,c+.12,.91,.21,.94,o,"metal");for(let d of fe)e(f+d*.26,3.24,c+.51,.071,4.77,.12,s,"metal")}}function u(h,f){n(h,0,c+.04,0,()=>{if((a||!t.open)&&(gn(t,f,5.71,r,4273975,!0),i))for(let d=-1;d<=1;d++){let g=d*(f/3-.16),x=d?1.35:1.58;e(g,x-.41,.02,1.07,x-.65,.71,14008215,"stone"),t.drum(g,x+.29,0,.84,.82,16772548,"plaster",.38);for(let p of fe)t.beam(g+.31*p,x+.6,.26,g,x+.13,.39,.061,s,"metal");t.ball(g,x+.11,.39,.17,.24,.12,6925733,"lit")}for(let d of[.67,5.74])e(0,d,.21,f+.24,.16,.43,s,"metal");if(i)for(let d of fe)e(d*f/2,3.18,.22,.14,5.17,.18,s,"metal")})}if(a)u(0,9.91);else for(let h of fe)u(h*4.22,5.14)})}function U2(t){let{box:e,beam:n,near:i,at:s,face:r}=t,o=5657428,a=12167315,c=6805446;qt(t),Wt(t,6.67,o,"concrete",2370611),cn(t,2370611),vs(t,6.66,o,12367790);for(let u of fe)e(0,5.73,6.21*u,15.78,1.81,.61,2370611,"metal"),e(7.57*u,5.73,0,.56,1.81,12.39,2370611,"metal"),s(u*7.77,0,0,u*nt,()=>{gn(t,10.77,4.81,a,4539473,!0),l(11)}),t.open||s(4.38*u,0,6.34,0,()=>{gn(t,5.82,4.81,a,4341837,!0),l(6)});function l(u){if(i)for(let h=0;h<2;h++){let f=1.12+1.67*h;e(0,f,.1,u*.93,.12,.74,7422258,"wood");for(let d=0;d<u;d++){let g=(d-(u-1)/2)*.91;e(g,f+.53,.09,.84,.84,.11,[5470102,12210995,14524983,7384230,14671292][(d+h)%5],"plain",0,-.13),e(g,f+.52,.16,.39,.39,.09,2370611,"plain",0,0,.29*d)}}}mn(t,"VINYL",5.79,6.61,5.69,c),hh(t,3.13,8.82),s(6.88,11.84,0,nt,()=>{e(0,0,0,11.72,10.44,.41,2370611,"metal"),e(0,0,.24,11.34,10.17,.13,15195858);for(let d of fe)n(4.48*d,3.84,-.13,4.48*d,-5.15,-6.31,.23,2370611,"metal"),n(4.48*d,-5,-.18,4.48*d,-5,-6.41,.23,2370611,"metal"),e(4.48*d,0,-.34,.24,10,.26,2370611,"metal");let u=i?48:16,h=(d,g,x)=>[g*Math.cos(d*2*Math.PI/u),g*Math.sin(d*2*Math.PI/u),x];function f(d,g,x){r(Array.from({length:u},(p,m)=>h(m,d,g)),x,"metal")}f(4.93,.61,1315866);for(let d=0;d<u;d++)r([h(d,4.93,.31),h(d+1,4.93,.31),h(d+1,4.93,.61),h(d,4.93,.61)],2370611,"metal");if(i)for(let d=0;d<11;d++){let g=4.71-d*.25;for(let x=0;x<u;x++)r([h(x,g,.618),h(x+1,g,.618),h(x+1,g-.052,.618),h(x,g-.052,.618)],x%24<4?4868951:2303278,"metal")}f(1.76,.64,12271918),f(.19,.67,16772548)})}function N2(t){let{box:e,at:n,near:i}=t,s=15976235,r=9859372,o=16768337;qt(t,8882568),Wt(t,5.89,s,"metal",r),e(0,5.99,0,15.83,.21,12.72,s,"metal");for(let a of fe){for(let c of[.29,5.93])e(a*7.73,c,0,.44,.39,12.67,o,"metal"),(a<0||c>1)&&e(0,c,6.25*a,15.57,.41,.4,o,"metal");for(let c of fe)e(a*7.62,3.01,c*6.14,.56,5.97,.58,o,"metal");if(n(a*7.63,0,0,a*nt,()=>{for(let c of fe){e(c*2.88,3.07,.13,5.69,5.37,.24,s,"metal");for(let l of[1.01,4.44])e(c*l,3.05,.32,.13,5.58,.19,r,"metal");if(i){for(let l=0;l<4;l++)e(c*5.55,1.29+l*1.14,.33,.77,.29,.29,o,"metal"),e(c*2.77,1.29+l*1.15,.29,3.12,.72,.12,15119148,"metal");e(c*1.42,2.44,.53,1.33,.17,.18,9214365,"metal")}}}),t.open||n(a*4.37,0,6.06,0,()=>gn(t,5.95,4.28,s,4273974)),i)for(let c=0;c<6;c++)e(a*(1.85+c*.93),.79,6.37,.31,1.36,.12,o,"metal");if(e(4.32*a,1.52,6.57,5.51,.21,1.48,16772548,"stone"),e(4.32*a,.79,6.19,5.61,1.39,.31,s,"metal"),t.beam(a*6.47,2.45,6.14,a*6.47,4.14,8.87,.12,9214365,"metal"),i)for(let c=0;c<3;c++)t.drum(a*(4.83+c*.52),1.91,6.72,.36,.56,c===1?12666411:16772548,"plain",.43)}e(0,4.69,7.77,13.72,.16,3.31,o,"metal",0,.29);for(let a=-9;a<=9;a++)e(a*.78,6.14,0,.23,.14,12.4,o,"metal"),i&&(e(a*.78,3,-6.26,.28,5.43,.22,o,"metal"),a&&e(a*.72,4.8,7.77,.14,.13,3.26,s,"metal",0,.29))}function Pf(t,e,n,i,s,r,o){let a=t.near?20:8,c=(u,h)=>[i*Math.cos(u*Math.PI/a),e+s*Math.sin(u*Math.PI/a),n+h],l=Array.from({length:a+1},(u,h)=>h);t.face(l.map(u=>c(u,.21)),o,"plaster"),t.face(l.map(u=>c(a-u,-.21)),r,"stone");for(let u=0;u<a;u++)t.face([c(u,-.21),c(u+1,-.21),c(u+1,.21),c(u,.21)],r,"metal"),t.near&&t.beam(...c(u,.21),...c(u+1,.21),.14,r,"metal")}function F2(t){let{box:e,at:n,near:i,drum:s,ball:r}=t,o=5791566,a=3619890,c=5466417,l=[16310952,15986411,11613764,16761180,15047595,16643811];qt(t,10394245),Wt(t,6.91,o,"wood",a,4602158),cn(t,o),e(0,6.98,0,15.58,.21,12.47,10328204,"pave");for(let h of fe){e(0,7.24,h*6.13,15.7,.67,.42,o,"stone"),e(h*7.61,7.24,0,.48,.67,12.16,o,"stone"),e(h*7.61,7.63,0,.71,.17,12.38,7436135,"stone"),t.open||n(h*4.4,0,6.48,0,()=>gn(t,5.86,5.37,a,5064245,!0)),n(h*7.61,0,0,h*nt,()=>{for(let f of fe)t.win(2.73*f,3.08,.01,4.71,4.47,a,4805433,2),u(f*2.88,1.14,2.19,f+3)});for(let f of[1.71,7.22]){e(f*h,2.94,6.44,.54,5.77,.77,o,"wood");for(let d of[.53,5.49])e(f*h,d,6.45,.79,.71,.98,a,"stone");if(i){for(let d of[.94,5.08])e(f*h,d,6.45,.83,.11,1,12224837,"metal");for(let d of[-.14,.14])e(f*h+d,3.01,6.86,.068,3.92,.09,9210471,"wood")}}if(i){t.beam(7.23*h,5.53,6.69,7.23*h,5.53,8.07,.13,2370611,"metal");for(let f of fe)t.beam(h*7.23,5.52,8.01,h*7.23+.46*f,4.11,8.01,.046,2370611);n(h*7.23,3.41,8.01,0,()=>u(0,0,1.13,h+4))}for(let f=0;f<5;f++)u(h*(2.71+f*1.35),7.68+.54*(f%2),1.85+1.08*(f%2),(f+h+2)%6);if(i)for(let f=0;f<3;f++)u(h*(3.04+f*2.33),8.99,1.24,(f+3)%6)}function u(h,f,d,g){if(!i)return e(h,d*.48,f,1.5,d*.88,1.27,c,"leaf");s(h,d*.27,f,.84,d*.5,g%2?10048056:10326915,"stone",1.23,8),r(h,d*.64,f,1.63,d*.69,1.49,c,"leaf");for(let x=0;x<7;x++){let p=h+.51*Math.cos(x*2.4),m=f+.48*Math.sin(x*2.4),S=d*(.93+.14*Math.sin(x+g));t.beam(h,d*.58,f,p,S,m,.069,c),r(p,S,m,.48,.46,.49,l[g],"plaster")}}if(e(0,6.48,6.49,15.86,1.56,.63,o,"wood"),e(0,7.33,6.41,16.08,.25,.97,8553068,"stone"),Pf(t,7.38,6.6,3.32,1.53,a,o),mn(t,"FLOWERS",6.51,6.86,8.54,16772548),i)for(let h=0;h<7;h++){let f=2*h*Math.PI/7;r(.44*Math.cos(f),8.06+.41*Math.sin(f),6.87,.53,.51,.19,l[h%6],"plaster")}}function O2(t){let{box:e,at:n,drum:i,near:s,face:r}=t,o=9720898,a=11640195;qt(t,9342341),Wt(t,8.67,o,"brick",2370611,2961457),cn(t,2370611),vs(t,8.68,o,5592152);for(let c of fe){if(n(7.62*c,0,0,c*nt,()=>{t.win(-1.09,4.57,0,6.81,3.54,2370611,4804698,5),e(-1.09,4.53,.13,6.83,.14,.15,2370611,"metal"),e(4.01,1.93,.12,1.98,3.75,.21,9214365,"metal"),s&&e(4.71,1.79,.31,.12,.43,.22,2370611,"metal")}),e(6.39*c,3.24,6.3,2.31,6.44,.89,o,"brick"),!t.open&&(e(3.38*c,1.89,5.49,4.05,3.6,.11,2696486,"metal"),s)){i(3.43*c,1.18,6.31,1.46,2.16,c<0?10173737:9214365,"metal");for(let l of[.62,1.67])i(3.43*c,l,6.31,1.51,.083,2370611,"metal")}if(s){e(5.23*c,2.86,6.51,.17,5.61,.35,9214365,"metal");for(let l=0;l<(c>0?4:2);l++){let u=c*8.46,h=c>0?.42:7.11;i(u,.54+l*.85,h,2.6,.78,2370611,"metal",2.6,18),i(u,.94+l*.85,h,1.36,.061,1381913,"metal",1.36,16)}}}if(e(0,5.87,6.47,10.96,.51,.68,a,"stone"),e(0,4.41,6.22,10.4,2.41,.32,4539720,"blind"),e(0,7.52,6.31,13.42,2.09,.31,16772548,"plaster"),mn(t,"AUTOPARTS",7.54,6.54,10.39,2370611),!!s){for(let c=0;c<8;c++)e(0,3.33+c*.29,6.42,10.39,.061,.12,9214365,"metal");n(6.71,1.43,7.86,-.46,()=>{let c=(l,u,h)=>[u*Math.cos(l*Math.PI/12),u*Math.sin(l*Math.PI/12),h-u*.17*Math.sin(l*Math.PI/12)];for(let l=0;l<24;l++){let u=l,h=l+1;r([c(u,1.31,-.42),c(h,1.31,-.42),c(h,1.31,.42),c(u,1.31,.42)],l%2?3618104:2370611),r([c(u,.73,.42),c(h,.73,.42),c(h,.73,-.42),c(u,.73,-.42)],9214365,"metal"),r([c(u,1.31,.42),c(h,1.31,.42),c(h,.73,.42),c(u,.73,.42)],2370611),r([c(u,1.31,-.42),c(u,.73,-.42),c(h,.73,-.42),c(h,1.31,-.42)],2370611),l%4===0&&t.beam(0,0,0,...c(l,.76,.14),.19,9214365,"metal")}})}}function B2(t){let{box:e,at:n,drum:i,near:s}=t,r=11766104,o=13280617,a=9266493;for(let c of fe)for(let l of fe)i(c*8.35,.29,l*8.37,.49,.57,7422258,"wood"),i(c*8.16,3.05,l*7.84,.39,5.96,r,"wood");e(0,.14,0,19.46,.18,18.86,r,"wood"),Wt(t,5.86,r,"wood",7422258,3426118),cn(t,7422258);for(let c of fe)if(n(c*7.61,0,0,c*nt,()=>{if(t.win(0,3.14,.01,10.91,2.37,7422258,4540469,3),s)for(let l=0;l<20;l++)e((l-9.5)*.57,1.11,.13,.33,1.68,.16,a,"wood")}),t.open||n(4.39*c,0,6.04,0,()=>gn(t,5.88,4.37,7422258,4077867)),e(4.31*c,1.58,6.51,5.71,.18,1.29,a,"wood"),!!s){for(let l=0;l<2;l++){let u=c*(2.67+l*2.08);i(u,1.27,8.29,1.22,.19,r,"wood");for(let h of fe)for(let f of fe)t.beam(u+h*.43,.24,8.29+f*.44,u+h*.28,1.27,8.29+f*.28,.1,7422258,"wood")}n(c*7.16,.29,7.67,-.32*c,()=>{let l=c>0?3505548:14268024;for(let u=-5;u<=5;u++){let h=u*.158,f=6.14*Math.sqrt(1-(u/5.65)**2);e(h-.35,3.07-h*.1,-.44,.162,f,.24,l,"plain",0,-.14,.1)}e(-.41,3.84,-.36,1.76,.86,.11,16772548,"plain",0,-.14,.1)})}if(s)for(let c=0;c<22;c++)e((c-10.5)*.88,.235,0,.049,.044,18.75,a,"wood");for(let c=0;c<4;c++){let l=19.18-4*c,u=18.45-4*c;if(t.roof(0,5.43+1.52*c,0,l,u*.341,u,c%2?o:12163425,"wood"),!!s)for(let h=0;h<4;h++){let f=h%2?u:l,d=h%2?l:u;n(0,0,0,h*nt,()=>{for(let g=0;g<Math.floor(f/.46);g++){let x=-.5*f+.43+g*.46,p=.32+.17*Math.sin(g*42+c);e(x,5.39+1.52*c,d/2-.02,.49,.11,p,g%3===0?a:o,"wood",0,.71)}})}}}function z2(t){let{box:e,at:n,face:i,near:s,beam:r,drum:o}=t,a=9125420,c=14931386,l=5922398;qt(t,13287849),Wt(t,5.48,c,"plaster",a,6304546),e(0,7.89,0,10.72,4.87,9.95,c,"plaster");function u(h,f,d){let g=s?14:6,x=(p,m)=>{let S=f*(1-m);return[p*S,h+d*(.42*m+.58*m*m)+Math.pow(p,4)*(1-m)*.89,S]};for(let p=0;p<4;p++)n(0,0,0,p*nt,()=>{for(let m=0;m<g;m++){let S=2*m/g-1,w=2*(m+1)/g-1,_=s?3:2;for(let E=0;E<_;E++){let T=E/_,R=(E+1)/_,I=x(S,T),M=x(w,T),y=x(w,R),P=x(S,R);if(i(R===1?[I,M,y]:[I,M,y,P],l,"slate"),s&&m===0)r(...I,...P,.21,3157803,"metal");else if(s){let O=x(S+.014,T),V=x(S+.014,R),q=[I,O,V];R!==1&&q.push(P),i(q.map(([Y,X,te])=>[Y,X+.025,te]),3553852,"metal")}}if(s){let[E,T,R]=x(S,0),[I,M,y]=x(w,0);i([[E,T-.31,R],[I,M-.31,y],[I,M,y],[E,T,R]],7422258,"wood"),r(E,T,R,I,M,y,.19,l,"slate"),i([[I,M-.23,y],[E,T-.23,R],[E*.65,h-.5,R*.65],[I*.65,h-.5,y*.65]],a,"wood")}}})}u(5.06,9.65,4.85),u(10.24,7.16,4.9),o(0,15.46,0,.61,1.22,12224837,"metal",.12);for(let h=0;h<4;h++)n(0,0,0,h*nt,()=>{let f=h%2?7.64:6.24,d=h%2?12:14.8;if(e(0,4.56,f,d+.33,.52,.45,a,"wood"),e(0,9.92,h%2?5.4:5,11.06,.35,.34,a,"wood"),s)for(let g of fe)t.win(2.39*g,9.12,h%2?5.39:5.03,4.15,1.25,7422258,7489586,5);for(let g of fe){let x=d*.292*g;if(s&&e(g*5.18,8.04,h%2?5.38:4.99,.39,4.52,.38,a,"wood"),h%2===0&&(e(g*8.14,2.77,8.14,.47,5.52,.47,a,"wood"),e(g*8.14,.42,8.14,.71,.67,.71,l,"stone")),!(!h&&t.open)&&(t.win(x,2.77,f,d*.347,2.55,7422258,8806730,s?7:1),s))for(let p of[2.26,3.21])e(x,p,f+.13,d*.347,.093,.13,7422258,"wood")}if(s&&!h)for(let g of fe)t.ball(g*6.14,3.66,6.99,1.23,1.52,1.23,15100999,"lit"),o(g*6.14,4.65,6.99,.17,.91,12224837,"metal")});e(0,3.96,6.47,3.29,1.23,.32,7422258,"wood"),mn(t,"TEA",3.96,6.69,1.97,16772548)}function V2(t){let{box:e,at:n,near:i}=t,s=14182300,r=6994868,o=15383137,a=10192558;if(qt(t,12627349),Wt(t,7.63,a,"plaster",s,8408414),cn(t,a),vs(t,7.69,16772548,9799296),e(0,6.42,6.31,15.77,1.64,.52,a,"plaster"),e(0,7.28,6.29,15.78,.24,.71,16772548,"stone"),e(0,7.44,6.66,8.61,1.84,.49,s,"plaster"),Pf(t,8.35,6.7,4.32,1.94,16772548,s),mn(t,"CANDY",7.54,6.99,5.51,16772548),i)for(let l of[-1,0,1]){let u=l*1.67;t.ball(u,9.12-.29*Math.abs(l),7.04,.74,.72,.21,l?o:16772548,"lit");for(let h of fe)e(u+h*.41,9.12-.29*Math.abs(l),7.03,.22,.46,.17,r,"plain",0,0,h*.32)}function c(l,u){for(let h=0;h<u;h++){let f=[r,s,a,s][h%4],d=l*((h+.5)/u-.5);e(d,5.08,.88,l/u,.14,2.19,f,"plain",0,.57),i&&(e(d,4.32,1.77,l/u,.42,.13,f),t.ball(d,4.11,1.77,l/u,.49,.15,f,"plaster"))}if(gn(t,l,4.71,r,5785439,!0),!!i)for(let h=0;h<2;h++){e(0,.98+1.33*h,.12,l-.21,.11,.73,16772548,"wood");for(let f=0;f<Math.floor(l/1.03);f++){let d=(f-(Math.floor(l/1.03)-1)/2)*1.03,g=[s,o,r,a,16772548][(h+f)%5];t.drum(d,1.43+h*1.33,.06,.65,.76,g,"plaster",.65,7),t.drum(d,1.84+h*1.33,.06,.65,.11,16772548,"metal",.65,7),e(d,1.44+h*1.33,.38,.38,.31,.05,16772548)}}}for(let l of fe)e(7.16*l,2.98,6.39,.74,5.88,.75,o,"plaster"),e(7.16*l,.84,6.39,.83,1.66,.86,r,"wood"),n(l*7.64,0,0,l*nt,()=>c(10.43,10)),n(l*4.22,0,6.41,0,()=>{t.open?e(0,5.08,.88,5.77,.14,2.19,s,"plain",0,.57):c(5.77,6)}),t.drum(l*8.67,.66,7.74,.94,1.22,7422258,"wood",1.31,8),t.box(l*8.67,1.82,7.74,.17,1.38,.17,7422258,"wood"),t.ball(l*8.67,2.89,7.74,2.11,2.16,2.03,7838005,"leaf");e(0,.134,7.81,2.82,.047,1.63,s)}function H2(t){let{box:e,at:n,near:i}=t,s=11233101,r=15059373,o=5738938;qt(t,11908013),Wt(t,8.65,s,"brick",7422258),cn(t,7422258),vs(t,8.68,s,6577755),t.hvac(-4.33,8.77,-1.23,.99);for(let a=0;a<4;a++)n(0,0,0,a*nt,()=>{let c=a%2?12.52:15.58,l=a%2?7.63:6.25;e(0,7.32,l,c,1.97,.41,r,"plaster");for(let u of[6.24,8.37])e(0,u,l,c+.32,.26,.7,7422258,"wood");if(a!==2){a||mn(t,"SHOP",7.32,l+.33,6.28,9649453);for(let u of fe){let h=u*c*.293;if(e(u*(c/2-.43),4.47,l,.83,8.86,.68,s,"brick"),e(u*(c/2-.43),.64,l,.92,1.23,.79,9538434,"stone"),!(!a&&t.open)&&(n(h,0,l+.21,0,()=>{if(gn(t,c*.323,5.81,7422258,5915973,!0),i){e(0,1.03,0,c*.32,.24,.71,r,"stone");for(let f=0;f<4;f++){let d=(f-1.5)*.81;e(d,1.79+.18*Math.cos(f),.13,.68,1.29+.36*Math.cos(f),.42,[6787224,15182926,9978680,14335193][f],"wood"),e(d,1.78,.36,.51,.22,.08,16772548)}e(0,3.8,.11,.13,4.03,.13,7422258,"wood")}}),!a))for(let f=-4;f<=4;f++){let d=f%2?16772548:o;e(h+f*.606,5.38,l+1.08,.604,.19,2.31,d,"plain",0,.55),i&&e(h+f*.606,4.58,l+2.01,.604,.49,.13,d)}}a%2&&e(0,3.17,l,.79,6.34,.73,s,"brick")}});hh(t,-3.39,8.42),i&&(t.drum(-8.66,2.37,8.86,.22,4.67,2370611,"metal"),t.drum(-8.66,.56,8.86,.54,.93,2370611,"metal",.31),t.drum(-8.66,5.01,8.86,.53,.88,16772548,"lit",.83),t.drum(-8.66,5.64,8.86,1.02,.41,2370611,"metal",.21),dc(t,3,4.36,8.31))}function G2(t){let{box:e,at:n,near:i,win:s}=t,r=16118503,o=3693959,a=13946304;qt(t,13089183),Wt(t,5.51,r,"plaster",o),e(-1.01,8.52,-1.46,12.41,6.17,8.91,r,"plaster"),e(-3.87,8.52,3.98,6.69,6.17,2.14,r,"plaster"),e(-1.01,11.67,-1.46,12.67,.31,9.13,r,"plaster"),e(-3.87,11.67,3.98,6.86,.31,2.36,r,"plaster"),e(-1.01,11.89,-1.46,12.19,.13,8.63,14867407,"pave"),e(2.48,5.55,4.62,6.58,.22,3.11,a,"pave"),e(2.13,7.53,3.05,2.44,4.07,.23,o,"wood"),s(-3.91,8.71,5.06,2.06,3.67,o,4481413,2);for(let c of fe)t.open||n(4.41*c,0,6.13,0,()=>{e(0,2.14,0,5.95,4.25,.17,r,"plaster"),s(0,2.71,.12,3.61,2.51,o,5663105)}),n(c*7.61,0,0,nt*c,()=>s(0,2.85,0,4.86,2.59,o,5464697,3)),n(c<0?-7.22:5.22,0,-1.43,nt*c,()=>s(.17,8.41,.03,2.71,4.27,o,6386315,2)),n(-1.14,0,-5.95,Math.PI,()=>s(2.68*c,8.41,0,2.71,2.86,o,5464697));cn(t,o),e(-4.77,5.47,6.87,6.54,.46,3.55,r,"plaster");for(let c of[-7.58,-2.14])e(c,2.72,7.87,.86,5.41,.86,r,"plaster"),e(c,4.51,7.87,1.52,1.57,.82,r,"plaster",0,0,.69);e(-4.77,6.02,8.53,6.62,.76,.35,r,"plaster"),t.rail(-4.77,6.22,8.53,6.62,1.14,o),n(7.7,0,-1.55,nt,()=>t.rail(0,5.4,0,8.88,1.19,o));for(let c=0;c<14;c++){let l=(c+1)*.39;e(7.46-c*.39,l/2,7.58,.41,l,2.61,r,"plaster"),i&&e(7.46-c*.39,l+.04,7.58,.42,.09,2.55,a,"stone")}if(t.beam(7.76,.46,8.95,2.09,6.12,8.95,.42,r,"plaster"),e(2.07,5.55,6.84,1.19,.23,1.69,a,"pave"),!!i){for(let[c,l,u]of[[-6.49,5.66,6.84],[-3.14,5.66,7.01],[6.62,5.56,1.83],[8.65,.12,7.89]])t.drum(c,l+.43,u,.68,.94,10049598,"stone",.99),t.ball(c,l+1.31,u,1.41,1.75,1.48,4682314,"leaf");for(let c=0;c<18;c++){let l=2+.3*c;t.ball(-2.35+.37*Math.sin(c),l,8.41+.36*Math.cos(4*c),.93,1.1,.81,c%3?11228040:5272138,"leaf")}}}function W2(t){let{box:e,at:n,near:i,face:s,beam:r}=t,o=15725818,a=9920062,c=5782057,l=4084582;qt(t,o),Wt(t,4.91,a,"wood",c,l),t.roof(0,4.65,0,14.61,11.53,18.55,o,"plaster",0,nt);for(let u of fe){n(0,0,u*7.34,u<0?Math.PI:0,()=>{s([[-8.83,4.65,.02],[8.83,4.65,.02],[0,15.77,.02]],a,"wood"),e(0,4.77,-.63,17.55,.47,1.74,c,"wood"),t.win(0,9.08,.12,5.69,4.13,c,l,3);for(let h of fe)r(0,15.72,.17,8.92*h,4.58,.17,.48,c,"wood"),r(h*2.35,4.88,.18,h*2.35,12.64,.18,.24,c,"wood"),i&&r(0,11.71,.17,3.42*h,7.33,.17,.32,c,"wood")}),t.open||n(u*4.38,0,6.27,0,()=>gn(t,5.81,4.26,c,l)),e(8.76*u,2.49,0,.56,4.83,14.61,o,"plaster",0,0,-.17*u);for(let h of[-6.11,6.21])e(7.96*u,2.36,h,1.14,4.56,.36,a,"wood"),e(8.23*u,2.37,h,.26,4.61,.39,c,"wood",0,0,-.16*u);if(i){for(let h of[-6.91,-4.41,-1.98,.31,3.42,6.51])t.ball(u*8.46,.63,h,2.45,1.42,2.73,o,"plaster");for(let h=0;h<5;h++){let f=(4.93+h*.57)*u,d=[3690900,2709090,9911098][h%3];e(f,2.47,8.34,.38,4.72,.17,d,"metal",0,-.14,.11*u),e(f-.21*u,4.21,8.13,.37,.45,.22,16772548,"plain",0,-.14,.11*u),e(f,2.31,8.54,.44,.73,.32,2370611,"metal")}e(u*6.09,1.34,8.52,3.61,.29,.41,a,"wood")}}cn(t,c,l),n(6.51,0,.76,nt,()=>{t.roof(0,7.66,0,5.91,3.11,4.97,o,"plaster",0,nt),s([[-2.35,7.66,2.97],[2.35,7.66,2.97],[0,10.58,2.97]],c,"wood"),t.win(0,8.67,2.99,1.6,1.27,c,l)}),e(0,6.08,7.61,6.97,1.43,.34,4481389,"wood"),mn(t,"SKI",6.08,7.84,2.82,16772548)}function X2(t){let{box:e,at:n,near:i,face:s}=t,r=10970448,o=9602937,a=4015933;qt(t),Wt(t,10.56,r,"brick",a),vs(t,10.62,o,7827048),cn(t,a);for(let c of fe){e(0,5.61,c*6.24,15.65,.51,.46,o,"stone"),e(0,10.28,c*6.24,15.92,.51,.51,o,"stone");for(let l=-1;l<=1;l++)n(0,0,c*6.24,c<0?Math.PI:0,()=>{t.win(l*4.51,8.16,.06,2.27,3.47,a,3491928),e(l*4.51,6.39,.11,2.59,.23,.47,o,"stone")});t.open||n(c*4.41,0,6.51,0,()=>{if(gn(t,5.86,5.34,a,5524802,!0),i)for(let l of fe){let u=1.28*l,h=c*l>0?13935953:14539475;t.drum(u,1.48,.04,.62,1.47,a,"metal",.34),t.drum(u,2.77,.04,1.21,1.65,h,"plaster",1.09);for(let f of fe)t.beam(u+.49*f,3.51,.05,u+.89*f,2.63,.19,.38,h,"plaster");t.ball(u,3.99,.1,.79,.91,.72,16772548,"plain")}}),i&&(dc(t,3,c*5.26,8.16),e(c*7.29,5.33,6.38,.22,10.56,.31,9214365,"metal"))}n(-7.61,0,0,-nt,()=>{for(let c of[-2.7,2.7])for(let l of[2.91,8.03])t.win(c,l,0,3.12,3.29,a)}),n(7.64,0,0,nt,()=>{e(0,5.41,.01,12.36,10.74,.22,11974830,"stone");let c=12216125,l=3160899,u=16115660,h=.15;function f(d,g){h+=.019,s(g.map(([x,p])=>[x,p,h]),d,"plaster")}if(f(c,[[-5,4.6],[2,2.61],[5.62,8.31],[-.65,9.46]]),f(l,[[-3.73,6.62],[.47,3.21],[3.58,8.71],[.36,9.64],[-2.24,8.89]]),f(u,[[-1.88,5.36],[-.27,4.71],[1.14,6.08],[.97,7.91],[-.74,8.1],[-1.99,7.34]]),f(l,[[-1.89,6.75],[-.88,6.39],[-.55,6.79],[-1.5,6.96]]),f(l,[[-.18,6.81],[.22,6.52],[.94,6.96]]),f(c,[[-1.43,5.78],[-.75,5.43],[-.21,5.68]]),f(l,[[-5.48,.47],[5.63,.62],[1.4,4.38],[-2.12,3.69]]),f(u,[[-3.6,.68],[.73,2.21],[-.65,3.74]]),i)for(let d=0;d<7;d++)t.beam(-5.96,.79+d*1.41,.38,-4.12,2.19+d*1.27,.38,.09,l),t.beam(4.28,.97+d*1.31,.38,5.91,2.6+d*1.31,.38,.074,l)})}function q2(t){let{box:e,at:n,near:i,drum:s}=t,r=4011082,o=16081826,a=6412518;qt(t,6050918),Wt(t,6.81,r,"metal",2370611,6962540),cn(t,r),vs(t,6.84,2370611,7366517),t.hvac(-4.63,6.97,-3.36,.91);for(let c=0;c<3;c++){let l=c===2?-1:1,u=c>0;n(u?7.68*l:0,0,u?0:6.23,u?nt*l:0,()=>{let h=u?12.26:15.41;e(0,5.57,.11,h,2.52,.68,r,"metal");for(let f of[4.51,6.57])e(0,f,.49,h,.117,.17,a,"lit");mn(t,"ARCADE",5.51,.54,8.42,o);for(let f of fe){let d=(h/2-2.94)*f;if(!u&&!t.open&&e(d,2.89,.03,5.46,3.11,.16,7816313,"glass"),u&&e(d,2.82,.12,5.87,3.09,.24,7685750,"glass"),e(d,.88,.29,5.43,1.59,.61,r,"metal"),e(d,1.78,.76,5.56,.22,1.67,o,"lit"),i)for(let g of fe){let x=d+g*1.18;s(x,.71,1.77,.21,1.24,9214365,"metal"),s(x,.18,1.77,.73,.18,2370611,"metal"),s(x,1.42,1.77,.97,.22,r,"metal"),s(x,1.57,1.77,.91,.13,o,"plain")}}})}for(let c of fe)n(7.49*c,0,6.19,.785*c,()=>{e(0,3.56,.82,2.39,6.89,.71,r,"metal");for(let l of[1.71,4.71,5.55,6.43])e(0,l,1.24,2.33,.14,.12,l<2?o:a,"lit")}),n(c*8.52,0,-5.37,0,()=>{e(0,6.21,0,1.71,6.56,.57,r,"metal");for(let l of fe)e(.84*l,6.22,.31,.095,6.46,.1,o,"lit");for(let l=0;l<4;l++)mn(t,"PLAY"[l],8.36-l*1.45,.38,.72,o);if(i)for(let l of[3.81,6.44])e(-c*.88,l,0,1.47,.13,.21,9214365,"metal")})}function Y2(t){let{box:e,near:n,at:i}=t,s=3423044,r=15132650;e(0,.12,0,15.58,.24,12.76,r,"pave");for(let o=0;o<4;o++)i(0,0,0,o*nt,()=>{let a=o%2?7.61:6.22,c=o%2?12.62:15.36;if(e(0,10.43,a,c,.21,.23,s,"metal"),o===0)for(let l of fe)e(l*(c+2.8)/4,.29,a,(c-2.8)/2,.21,.23,s,"metal");else e(0,.29,a,c,.21,.23,s,"metal");if(e(c/2-.06,5.32,a,.17,10.36,.17,s,"metal"),(o===2||o===3)&&(e(0,5.29,a-.18,c-.31,10.32,.14,10992585,"glass"),n))for(let l of[2.83,6.86])e(0,l,a-.04,c,.11,.14,9214365,"metal");if(n){for(let l of fe)e(l*c*.21,5.29,a,.071,10.26,.084,9214365,"metal");e(0,9.43,a-.31,c-.63,.073,.19,16772548,"lit")}o===2||o===3||(e(0,8.63,a-.13,c-.24,3.38,.13,10205131,"glass"),e(0,6.91,a,c,.08,.19,9214365,"metal"))});for(let o of fe)e(0,10.36,5.44*o,15.01,.12,1.29,8495028,"glass");if(n)for(let o of fe)e(7.14*o,10.36,0,.68,.12,9.61,9019829,"glass");if(n)for(let o of[-3.23,3.23])e(o,10.41,0,.07,.07,12.31,9214365,"metal");if(!t.open){pc(t,s,9546165);for(let o of fe)if(e(1.33*o,3.52,6.04,.094,6.81,.12,s,"metal"),i(o<0?-6.34:0,0,o<0?0:-4.98,o<0?nt:0,()=>{if(e(0,3.49,0,10.4,6.47,1.89,r,"metal"),!!n)for(let a=0;a<3;a++){let c=1.18+1.51*a;e(0,c+.61,.97,9.89,1.32,.11,11318458,"metal"),e(0,c,1.31,10,.17,.81,r,"metal"),e(0,c+1.18,1.22,9.86,.08,.29,16772548,"lit");for(let l=0;l<9;l++){let u=(l-4)*1.07;e(u,c+.51,1.31,.53,.78,.26,s,"metal",0,-.17),e(u,c+.51,1.46,.42,.61,.09,l%2?4678535:5265779,"lit",0,-.17)}}}),e(o*3.86,1.29,1.46,2.77,2.14,6.58,r,"metal"),e(o*3.86,2.39,1.46,3.05,.17,6.88,16184818,"plaster"),n)for(let a=0;a<4;a++){let c=3.79-1.55*a;e(o*3.86,2.61,c,1.39,.14,.95,9214365,"metal"),e(o*3.86,3.14,c-.34,1.39,1.08,.12,s,"metal",0,-.27),e(o*3.86,3.17,c-.26,1.21,.86,.06,3636387,"lit",0,-.27)}}}function Z2(t){let{box:e,near:n,at:i}=t,s=11974065,r=15197919;e(0,.12,0,17.92,.24,15.71,10327953,"concrete"),e(0,8.41,0,17.97,2.76,15.71,s,"concrete"),e(0,9.84,0,16.93,.16,14.71,13618891,"pave");for(let o of fe)e(0,10.13,o*7.61,17.96,.79,.51,s,"concrete"),e(o*8.74,10.13,0,.51,.79,14.74,s,"concrete");if(e(-7.93,3.57,0,1.74,7.12,15.54,s,"concrete"),e(0,3.57,-7.01,17.78,7.12,1.64,s,"concrete"),e(7.87,3.62,-2.62,1.95,7.14,7.61,r,"concrete"),e(-2.87,3.62,5.69,2.83,7.14,.83,r,"concrete"),e(2.87,3.62,5.69,2.83,7.14,.83,r,"concrete"),e(0,5.14,5.69,3.24,3.98,.83,r,"concrete"),t.open||pc(t,8222578,9279905),!!n){for(let o of[-1,1])i(o<0?-8.81:0,0,o<0?0:-7.84,o<0?-nt:Math.PI,()=>{let a=o<0?15.51:17.81;for(let c=0;c<5;c++){let l=a*(c-2)/5;c&&e(l-a/10,3.68,.016,.047,6.61,.07,9210247,"concrete");for(let u of fe)for(let h of[1.01,3.42,6.06])e(l+u*.89,h,.031,.083,.086,.07,8222578,"metal")}if(o>0){e(-3.17,2.01,.12,3.53,3.79,.21,7829367,"metal");for(let c of fe)e(-3.17+c*.83,2.01,.24,1.58,3.48,.13,s,"metal");e(-3.17,4.04,.26,2.32,.19,.53,16772548,"lit")}});for(let o of[-5,3.32,7.04])e(0,7.01,o,14.38,.11,.14,16772548,"lit");for(let o=0;o<2;o++)i(o?0:-7,0,o?-6.19:0,o?0:nt,()=>{for(let a of fe)e(a*3.42,3.83,.18,4.23,4.16,.19,r,"plaster"),e(a*3.42,3.91,.29,3.64,3.47,.11,a>0?2510688:12882266,"plaster"),t.ball(a*3.11,4.21,.36,1.86,1.74,.19,a>0?12748108:3690324,"plaster"),e(a*3.34,3.39,.59,3.23,.57,.082,r,"plaster",0,0,.41*a)});i(6.11,0,4.24,-.31,()=>{e(0,1.09,0,1.74,1.79,1.74,r,"concrete");for(let o=0;o<4;o++)e(0,2.43+o*.72,0,1.73,.79,.94,7885623,"metal",.51*o)})}}function K2(t){let{box:e,near:n,at:i,face:s,beam:r}=t,o=9999503,a=6972771,c=14734790;e(0,.12,0,18.34,.24,17.21,o,"concrete"),e(0,5.68,-8.25,18.49,11.27,.53,o,"concrete"),e(-8.98,5.68,0,.51,11.27,17.07,o,"concrete");let l=4.83,u=n?19:6,h=(d,g)=>{let x=nt*d/u;return[g,.25+l*(1-Math.cos(x)),-2.97-l*Math.sin(x)]};for(let d=0;d<u;d++){s([h(d,-8.69),h(d,8.89),h(d+1,8.89),h(d+1,-8.69)],11643555,"concrete");let g=h(d+1,8.89);s([h(d,8.89),[8.89,.23,-7.95],g],a,"concrete")}e(.1,5.12,-7.88,17.94,.18,.41,9214365,"metal"),e(8.99,2.67,-5.56,.36,4.91,5.08,o,"concrete"),e(5.02,.73,1.89,6.23,.98,1.91,a,"concrete",-.21),e(5.02,1.26,1.89,6.38,.12,2.05,9214365,"metal",-.21),t.open||pc(t,2370611,6656931);for(let d of fe)e(d*1.41,1.68,6.04,.18,3.21,.22,2370611,"metal"),e(d*5.13,.53,6.03,7.37,.59,.56,o,"concrete"),t.rail(d*5.13,.82,6.03,7.37,1.11,2370611);function f(d,g,x){for(let p=0;p<5;p++){let m=(p-2)*2.59,S=.24*Math.sin(p*1.81),w=[[-1.32,-1.23],[.35,-1.39],[1.71,-.26],[.91,1.63],[-1.57,.91]];for(let _=0;_<(n?3:2);_++){let E=[1.17,1,.71][_];s(w.map(([T,R])=>[m+T*E,d+R*E+S,g+(p*3+_)*.027]),_===0?2370611:x[_-1],"plaster")}if(n){let _=g+(p*3+3)*.027;r(m-1,d+.91,_,m+.49,d+.63,_,.16,c),r(m+.49,d+.63,_,m-.56,d-.73,_,.26,2370611),r(m-.56,d-.73,_,m+.81,d-.49,_,.24,2370611);for(let E=0;E<3;E++)e(m+.21*E,d-1.61,_,.046,.68+.64*Math.cos(E),.041,x[0])}}}if(f(8.02,-7.95,[11093810,13080902]),i(-8.71,0,0,nt,()=>f(7.15,.01,[5539751,13270701])),!!n){for(let d of fe)e(8.98,1.48,d*2.88,.17,2.61,.17,2370611,"metal"),e(-6.34+d*1.76,.92,1.31,.16,1.5,.16,9214365,"metal");for(let d of[-1,1])i(d<0?-9.24:0,0,d<0?0:-8.53,d<0?-nt:Math.PI,()=>{for(let g of[-7.56,-3.78,0,3.78,7.56])e(g,5.03,.22,.52,10.01,.52,a,"concrete"),e(g,.49,.28,.96,.93,.87,o,"concrete");e(0,10.09,.17,16.91,.37,.45,a,"concrete");for(let g=0;g<5;g++)e(-3.02+g*1.52,4.81,.15,1.09,2.13,.14,g%2?11036226:c,"plaster",0,0,-.31)});e(-6.34,1.71,1.31,4.31,.15,.15,2370611,"metal"),e(8.98,2.77,.24,.14,.11,6.87,2370611,"metal")}}var Df={"shop:0:3":R2,"shop:0:4":C2,"shop:1:3":I2,"shop:1:2":P2,"shop:4:1":D2,"shop:4:3":L2,"shop:5:2":U2,"shop:1:4":N2,"shop:1:1":F2,"shop:4:2":O2,"shop:4:4":B2,"shop:3:0":z2,"normal:shop_small":V2,"normal:shop_medium":H2,"shop:3:1":G2,"shop:3:2":W2,"shop:4:0":X2,"shop:5:0":q2,"shop:0:0":Y2,"shop:3:4":Z2,"shop:0:2":K2};var K=Math.PI,ne=[-1,1];function pt(t,e,n,i,s,r=!1){t.box(0,.074,0,e*2-.24,.148,e*2-.24,r?8750469:7835728,r?"concrete":"grass");let o=e-.12;if(t.box(n,.211,(o+i)/2,s,.138,o-i,13420214,"pave"),t.near)for(let a of ne)t.box(n+a*(s+.18)/2,.22,(o+i)/2,.18,.16,o-i,15855071)}function dt(t,e,n,i,s=1.15){if(t.box(e,.66,n,i,.88,s,5403448,"leaf"),!t.near)return;t.box(e,.37,n,i+.32,.42,s+.32,13943976,"stone");let r=Math.ceil(i/1.3);for(let o=0;o<r;o++)t.ball(e-i/2+i*(o+.5)/r,1.05,n,i/r*1.32,.8+.26*(o%3),s*1.16,[6521660,7836989,6125099][o%3],"leaf")}function bt(t,e,n,i,s,r,o,a,c=3491157){let{box:l,near:u,open:h}=t;if(h){l(e,.21,n-s/2,i,.14,s,13943976,"pave"),l(e,2.29,n-s+.18,i,4.02,.36,o,a),l(e,(r+4.3)/2,n-s/2,i,r-4.3,s,o,a),l(e,3.97,n-.18,i,.66,.36,o,a);for(let f of ne){l(e+f*(i-.25)/2,2.29,n-s/2,.25,4.02,s-.72,o,a);let d=(i-2.4)/2;l(e+f*(1.2+d/2),1.96,n-.18,d,3.36,.36,o,a)}u&&(l(e,4.26,n-s/2,1.7,.09,s*.55,16768149,"lit"),l(e,1.96,n-s+.39,i-.8,3.36,.08,15589574,"plaster"))}else if(t.box(e,(r+.14)/2,n-s/2,i,r-.14,s,o,a),l(e,1.96,n+.08,2.4,3.36,.16,4877184,"glass"),u){l(e,1.96,n+.19,.09,3.36,.1,c,"metal"),l(e,.49,n+.18,2.4,.42,.08,c,"metal");for(let f of ne)l(e+f*.19,1.7,n+.245,.058,.79,.13,14264652,"metal")}for(let f of ne)l(e+f*1.3,1.96,n+.13,.2,3.36,.35,c,"metal");l(e,3.79,n+.13,2.8,.3,.35,c,"metal"),u&&(l(e,3.71,n+.322,1.8,.075,.05,16768149,"lit"),l(e,.21,n+.25,2.4,.14,.52,12104613,"stone"))}function at(t,e,n,i,s,r,o=15589574){let{box:a,near:c}=t;a(e,n+.09,i,s+.11,.18,r+.11,7368563,"concrete");for(let l of ne)a(e,n+.345,i+l*(r-.23)/2,s+.13,.69,.36,o,"stone"),a(e+l*(s-.23)/2,n+.345,i,.36,.69,r-.59,o,"stone");if(c){a(e,n-.125,i,s+.32,.24,r+.32,o,"stone");for(let l of ne)a(e,n+.76,i+l*(r-.23)/2,s+.33,.14,.56,15855071),a(e+l*(s-.23)/2,n+.76,i,.56,.14,r-.79,15855071)}}function De(t,e,n,i,s,r,o,a,c=15855071){for(let l=0;l<e;l++){let u=n+(l-(e-1)/2)*r;t.win(u,i,s,o,a,c,5534341,2),t.near&&t.box(u,i-a/2-.065,s+.12,o+.33,.16,.43,15589574,"stone")}}function ln(t,e,n,i,s){t.at(e,n,i,0,()=>{if(t.box(0,0,.1,1,1,.2,14264652,"metal",0,0,K/4),t.box(0,0,.21,.85,.85,.11,s,"metal",0,0,K/4),t.near)for(let r=0;r<3;r++)t.box(0,0,.29+.012*r,.79,.15,.06,14264652,"metal",0,0,r*K/3)})}function J2(t){let{box:e,at:n,near:i}=t;pt(t,10,0,5,4.4),bt(t,0,5,15,11,9.7,10310209,"brick",2573941),at(t,0,9.7,-.5,15,11);for(let s of ne)dt(t,s*4.9,6.1,4.6),e(s*2.03,4.9,5.18,.67,9.46,.52,8469554,"brick"),e(s*4.59,.66,5.06,5.79,.97,.21,13943976,"stone"),n(s*7.5,0,-.5,s*K/2,()=>{for(let r of[2.78,7.28])De(t,3,0,r,0,3.21,1.32,2.15)});n(0,0,-6,K,()=>{for(let s of[2.78,7.28])De(t,5,0,s,0,2.88,1.36,2.15)}),e(0,4.99,-.5,15.26,.23,11.27,13943976,"stone");for(let s of[2.78,7.28])for(let r of ne)De(t,2,r*4.79,s,5,2.36,1.28,2.15);if(t.win(0,7.28,5,2.06,2.27,15589574,4351100,2),e(0,4.03,5.57,4.25,.31,1.6,15589574,"stone"),e(0,4.75,5.25,3.27,1.14,.37,2573941,"metal"),ln(t,0,4.82,5.43,2573941),t.hvac(3.83,9.88,-2.63,1.28),!!i)for(let s of ne)e(s*2.03,9.15,5.24,.93,.3,.64,15589574,"stone"),e(s*1.8,2.72,5.56,.28,.71,.31,16768149,"lit"),e(s*1.8,3.11,5.56,.41,.12,.41,3491157,"metal"),t.tree(s*7.65,.15,-7.52,4.65),t.drum(-4.3+.62*s,10.65,.8,.36,1.54,8554379,"metal"),t.drum(-4.3+.62*s,11.41,.8,.62,.14,3491157,"metal"),e(s*7.48,4.74,4.29,.21,9.1,.24,8554379,"metal")}function j2(t,e,n,i,s){let{drum:r,box:o,near:a}=t;r(e,n+.08,i,s,.16,5989480,"concrete",s,a?32:12),r(e,n+.18,i,s*.83,.04,14264652,"plain",s*.83,a?32:12),r(e,n+.205,i,s*.788,.025,5989480,"concrete",s*.788,a?32:12);for(let c of ne)o(e+c*s*.129,n+.23,i,s*.068,.04,s*.46,15855071,"lit");if(o(e,n+.23,i,s*.203,.04,s*.068,15855071,"lit"),a)for(let c=0;c<8;c++){let l=c*K/4;r(e+Math.cos(l)*s*.456,n+.185,i+Math.sin(l)*s*.456,.14,.1,16768149,"lit",.12,6)}}function $2(t){let{at:e,box:n,near:i}=t;pt(t,10,0,4,5,!0),bt(t,0,4,4.94,11.1,13.79,15195340,"stone",3491157),n(0,8.86,4.12,4.39,8.57,.38,3491157,"metal");for(let s of[6.68,10.91])t.win(0,s,4.32,4.04,3.95,8554379,4680834,4);n(0,4.28,4.67,5.15,.32,1.78,8554379,"metal");for(let s of ne){let r=s*5.4;n(r,4.72,-2.14,5.86,9.14,9.9,11162688,"brick"),n(r,4.8,-2.14,5.96,.31,10.03,15589574,"stone"),n(r,1.02,-2.14,6.04,1.7,10.08,15855071,"stone"),dt(t,r,3.98,4.74),s===1&&n(r,10.49,-2.14,5.86,2.4,9.9,5469577,"glass"),at(t,r,s===1?11.69:9.29,-2.14,5.86,9.9);for(let a of[3.3,7.01])De(t,2,r,a,2.81,2.44,1.48,2.12,3491157),e(s*8.33,a,-2.14,s*K/2,()=>De(t,3,0,0,0,2.79,1.88,2.12,3491157)),i&&e(r,a,-7.09,K,()=>De(t,2,0,0,0,2.45,1.65,2.12));if(i){n(2.5*s,6.98,3.35,.29,13.56,1.82,15855071,"stone"),n(s*1.74,2.49,4.16,.37,1.17,.24,16768149,"lit");for(let a=0;a<3;a++)n(s*(2.68+a*3.05),.157,7.69,.09,.018,3.72,15855071)}}if(at(t,0,13.79,-1.55,4.94,11.1,15855071),n(5.53,12.49,-1.84,6.17,.41,7.23,12104613,"concrete"),j2(t,5.53,12.695,-1.84,6.1),t.hvac(-5.41,9.47,-3.27),ln(t,-5.42,5,3.01,2573941),!!i){for(let s of[2.8,6.63,10.9])e(0,s,-7.11,K,()=>De(t,2,0,0,0,1.89,1.39,2.34));for(let s of ne)e(2.47*s,10.93,-1,s*K/2,()=>De(t,3,0,0,0,2.74,1.8,1.76));for(let s of[-5.6,-2.2,1.2])n(8.35,10.46,s,.16,2.27,.15,8554379,"metal");t.drum(-8.19,4.64,5.27,.105,9,8554379,"metal"),n(-7.09,8.3,5.27,2.2,1.22,.06,2573941),n(-7.09,7.95,5.29,2.2,.13,.08,15855071)}}function fr(t,e,n,i,s){let{box:r,near:o}=t;r(e,.27+s/2,n+.08,i,s,.16,5318181,"metal"),r(e,.19+s/2,n+.14,i-.38,s-.18,.16,12003104,"metal");for(let c of ne)r(e+c*(i/2+.13),.25+s/2,n+.2,.26,s,.48,13943976,"stone");r(e,s+.42,n+.2,i+.69,.35,.58,15589574,"stone");let a=s*.675;if(!o){r(e,a,n+.24,i*.89,s*.14,.061,3491157,"glass");return}for(let c=1;c<9;c++){let l=.2+(s-.22)*c/9;Math.abs(l-a)>.082*s&&r(e,l,n+.232,i-.39,.041,.057,8469554,"metal")}for(let c=-1;c<=1;c++)r(e+c*i*.28,a,n+.231,i*.243,s*.139,.04,3491157,"metal"),r(e+c*i*.28,a,n+.271,i*.218,s*.115,.047,3694711,"glass");r(e,.38,n+.234,i-.38,.23,.052,3491157,"metal");for(let c of ne)r(e+c*(i/2+.14),s-.34,n+.49,.23,.58,.12,12921894,"lit"),n!==0&&r(e+c*(i/2-.22),.303,n+(n>5?2:2.61),.107,.026,n>5?3.64:4.44,15855071)}function Q2(t){let{at:e,box:n,near:i}=t;pt(t,10,.45,4,14.3),n(-1.9,3.61,-1.67,10.96,6.93,13.2,11428682,"brick"),bt(t,5.4,4,3.64,10.6,5.3,11162688,"brick",8469554),at(t,5.4,5.3,-1.3,3.64,10.6),at(t,-1.9,7.07,-1.67,10.96,13.2),fr(t,-1.9,4.93,6.19,4.93),n(-1.9,6.63,5.11,10.99,2.37,.59,11162688,"brick");for(let s of ne)n(-1.9+4.97*s,4,5.09,.93,7.52,1,11162688,"brick"),n(-1.9+4.97*s,.88,5.11,1.03,1.27,1.08,13943976,"stone"),n(-1.9+4.97*s,7.78,5.11,1.16,.37,1.15,15855071,"stone"),n(-1.9+2.56*s,7.41,5.11,4.19,1.32,.59,11162688,"brick",0,0,-s*.215),n(-1.9+2.56*s,8.19,5.13,4.15,.26,.83,15589574,"stone",0,0,-s*.215);if(n(-1.9,7.79,5.11,1.35,1.42,.61,11162688,"brick"),n(-1.9,8.61,5.13,1.45,.26,.84,15589574,"stone"),n(-1.9,5.81,5.27,10.93,.26,.81,13943976,"stone"),ln(t,-1.9,6.91,5.41,12921894),t.hvac(-1.28,7.25,-5.31,1.3),e(-7.38,0,-1.67,-K/2,()=>De(t,3,0,3.95,0,3.43,1.93,2.1,3491157)),e(7.22,0,-1.3,K/2,()=>De(t,2,0,2.59,0,4.11,1.72,2.12)),e(-1.9,0,-8.27,K,()=>De(t,3,0,3.95,0,3.02,2,2.1,3491157)),!!i){for(let s of ne){let r=-1.9+s*4.37;t.drum(r,1.04,6.13,.29,1.53,12921894,"metal"),t.drum(r,1.58,6.13,.31,.224,15855071,"metal"),t.drum(5.41,6.11,-2.01+.61*s,.48,1.26,8554379,"metal"),t.drum(5.41,6.71,-2.01+.61*s,.65,.14,3491157,"metal")}n(5.4,4.13,4.47,3.39,.25,1.46,7946038,"metal"),n(5.4,4.02,4.94,2.59,.08,.1,16768149,"lit"),dt(t,-8.62,4.16,1.14),dt(t,8.44,2.86,1.22)}}function k2(t){let{box:e,at:n,near:i}=t;pt(t,10,0,2.1,18.75),bt(t,0,3,3.04,11.6,8.16,11162688,"brick",8469554);for(let o of ne)e(o*3.49,4.155,-2.8,3.94,8.01,11.6,11162688,"brick"),e(o*7.4,2.86,-3.1,3.88,5.42,10.4,10048064,"brick"),at(t,o*7.4,5.57,-3.1,3.88,10.4),fr(t,o*3.45,3,3.08,4.37),fr(t,o*7.4,2.1,2.91,4.09),t.win(o*3.45,6.47,3,2.33,1.26,15589574,5927297,3),e(o*5.25,4.1,3.19,.67,7.89,.66,11162688,"brick"),e(o*5.25,1.02,3.23,.86,1.47,.77,13943976,"stone"),n(o*9.34,0,-3.1,o*K/2,()=>De(t,3,0,3.07,0,2.9,1.68,1.61,12104613)),i&&(n(o*5.46,0,-2.8,o*K/2,()=>De(t,4,0,7.03,0,2.55,1.66,1.15,3491157)),t.hvac(o*7.4,5.75,-5.63,.85),e(o*1.57,2.33,3.36,.35,4.26,.66,15589574,"stone"));let s=i?16:6,r=o=>8.13+1.44*(1-(o/5.61)**2);for(let o=0;o<s;o++){let a=o*11.34/s-5.67,c=a+11.34/s,l=r(c)-r(a),u=Math.atan2(l,c-a),h=(a+c)/2,f=r(h);e(h,f,-2.75,Math.hypot(l,c-a)+.049,.31,12.62,4802904,"metal",0,0,u),e(h,(f+7.59)/2,-2.8,c-a,f-7.59,11.59,11162688,"brick"),i&&(e(a,r(a)+.165,-2.75,.057,.108,12.61,8554379,"metal"),e(h,f,3.58,Math.hypot(l,c-a)+.024,.317,.12,15589574,"stone",0,0,u))}if(n(0,0,-8.6,K,()=>{De(t,4,0,2.86,0,2.54,1.43,1.99),De(t,4,0,6.41,0,2.54,1.43,1.79)}),e(0,5.24,3.25,10.65,.31,.67,15589574,"stone"),e(0,4.06,3.65,3.41,.26,1.76,8469554,"metal"),ln(t,0,7.09,3.17,12921894),!!i)for(let o of ne){e(o*1.34,6.92,3.17,.27,.73,.24,16768149,"lit");for(let a=0;a<3;a++)e(o*5.32,.336,5.25+1.69*a,.35,.05,1.67,15580255,"plain",o*.47);t.drum(o*5.32,1.04,4.15,.29,1.53,12921894,"metal"),t.drum(o*5.32,1.58,4.15,.31,.224,15855071,"metal")}}function ho(t,e,n,i,s){t.box(e,n,i+.185,s,s,.37,15855071,"metal"),t.box(e,n,i+.4,s*.82,s*.28,.14,12921894,"lit"),t.box(e,n,i+.407,s*.28,s*.82,.15,12921894,"lit")}function ex(t){let{box:e,at:n,near:i}=t;pt(t,20,0,1,7.5),bt(t,0,1,11,16,5.35,15787982,"plaster",5669752),e(-10.5,2.75,-2.5,10,5.21,25,15855071,"plaster"),e(10.5,2.75,-7,10,5.21,16,15327699,"plaster"),at(t,0,5.35,-7,11,16,11295049),at(t,-10.5,5.35,-2.5,10,25,11295049),at(t,10.5,5.35,-7,10,16,11295049);for(let s of ne)t.win(s*2.94,2.45,1,2.73,2.93,3491157,5277074,2),e(s*3.48,2.14,4.86,.28,4.04,.28,5669752,"metal"),e(s*3.48,.65,4.86,.61,.93,.61,13943976,"stone"),n(s*15.5,0,s<0?-2.5:-7,s*K/2,()=>{De(t,s<0?5:3,0,2.76,0,4.49,2.88,2.4,5669752)}),t.hvac(10.32*s,5.53,-8.51,1.57),e(s*10.5,.76,s<0?10.13:1.13,10.1,1.19,.29,11162688,"brick"),e(s*10.5,4.74,s<0?10.13:1.13,10.1,.61,.29,11162688,"brick");e(0,4.29,3.27,8.53,.42,4.95,5669752,"metal"),e(0,4.52,3.27,8.7,.14,5.12,8554379,"metal"),i&&e(0,4.07,4.62,5.96,.081,.31,16768149,"lit"),De(t,2,-10.49,2.85,10.27,4.26,3.25,2.89,3491157),De(t,2,10.49,2.85,1.27,4.26,3.25,2.89,3491157),n(0,0,-15,K,()=>De(t,7,0,2.74,0,4.31,2.43,2.17,5669752)),n(-5.5,0,5.8,K/2,()=>De(t,2,0,2.67,0,3.68,2.56,2.39,3491157)),ho(t,-10.49,5.11,10.38,2.58),dt(t,-10.57,11.46,8.01),dt(t,10.54,2.42,8.01),e(11.13,.169,12.22,14.33,.064,14.56,7829365,"concrete"),e(11.13,.217,8.16,14.31,.035,6.01,9605259,"concrete");for(let s=0;s<5;s++)e(4.41+s*3.36,.246,8.15,.137,.027,5.93,15855071);if(i){for(let s of ne)t.tree(16.82*s,.15,-16.38,7.14),t.tree(-13.88+3.45*s,.15,15.61,s<0?5.99:7.18),t.drum(1.46*s,6.01,-11.42,1.07,1.09,8554379,"metal"),t.drum(1.46*s,6.58,-11.42,1.32,.19,3491157,"metal"),e(-10.49+s*4.56,2.75,10.14,.74,5.22,.39,11162688,"brick");e(0,4.26,5.84,5.39,.16,.08,15384182,"lit")}}function tx(t){let{box:e,at:n,near:i}=t;pt(t,20,0,5,8.92),bt(t,0,5,10,10,32.7,15327698,"stone"),at(t,0,32.7,0,10,10,15855071),t.hvac(-1.68,32.88,0,1.71);for(let s of ne)if(t.win(s*3.07,2.46,5,2.86,2.93,3491157,5601410,3),e(s*3.54,2.35,13.95,.63,4.23,.62,8554379,"metal"),i&&e(s*3.54,.77,13.95,.95,.99,.95,12104613,"stone"),dt(t,s*10.87,5.78,10.66,1.52),t.tree(s*13.12,.15,8.58,6.99,5669752),i){for(let r of[6.9,15.83])t.tree(s*r,.15,8.96,5.54);for(let r of[-9,-15])t.tree(s*13.16,.15,r,7.1)}for(let s=0;s<4;s++)n(0,0,0,s*K/2,()=>{let r=s===0?4.56:.17;e(0,(r+29.8)/2,10.7,8.21,29.8-r,11.4,14932942,"stone"),at(t,0,29.8,10.7,8.21,11.4,15855071),e(0,(r+29.65)/2,16.56,3.34,29.65-r,.58,4289168,"glass");for(let o of ne)e(o*2.13,(r+29.81)/2,16.56,.93,29.81-r,.71,15855071,"concrete"),n(4.105*o,0,10.7,o*K/2,()=>{if(!i){e(0,17.39,.052,10.48,23.54,.164,5338507,"glass");return}for(let a=0;a<6;a++){let c=6.99+a*3.96;e(0,c,.064,10.39,2.42,.16,3491157,"metal");for(let l=-2;l<=2;l++)e(l*2.053,c,.18,1.947,2.19,.106,5732748,"glass");e(0,c-1.28,.19,10.61,.17,.58,15855071,"concrete")}s!==0&&t.win(0,2.58,.08,9.83,2.8,8554379,5338762,6)});if(i){e(0,(r+29.65)/2,16.88,.11,29.65-r,.16,8554379,"metal");for(let o=0;o<=6;o++)e(0,4.87+o*3.96,16.88,3.31,.23,.16,3491157,"metal");t.hvac(0,29.98,11.71,1.54),e(0,30.27,8.38,2.52,.69,3.44,8554379,"metal")}});if(e(0,4.49,10.87,8.85,.45,11.89,12104613,"metal"),e(0,4.39,16.93,8.97,.44,.36,12921894,"metal"),ho(t,0,25.7,16.96,3.75),i)for(let s of ne){e(s*1.8,4.24,10.68,.21,.08,9.48,16768149,"lit"),e(s*11.78,.173,15.79,14.42,.093,7.44,7829109,"concrete");for(let r=0;r<5;r++)e(s*(5.5+r*3.18),.24,15.79,.13,.042,6,15855071)}}function uh(t,e){let{box:n,near:i}=t;for(let s=0;s<4;s++)n(0,0,e+s*.004,2.7,1.13,.22,3491157,"metal",0,0,s*K/4),n(0,0,e+.147+s*.004,2.32,.967,.12,15855071,"lit",0,0,s*K/4);if(i){for(let s=0;s<12;s++){let r=s*K/6;n(Math.sin(r),Math.cos(r),e+.238,.088,.212,.046,3491157,"metal",0,0,-r)}t.beam(0,0,e+.27,.73,.42,e+.27,.097,3491157,"metal"),t.beam(0,0,e+.28,-.41,.32,e+.28,.136,3491157,"metal")}}function nx(t){let{at:e,box:n,near:i,beam:s,roof:r}=t;pt(t,20,0,10,5.34),bt(t,0,10,8,21,7.61,11555646,"brick",6833203),n(0,7.64,-.5,9.18,.38,22.22,15589574,"wood"),r(0,7.82,-.5,22.24,4.65,9.19,4802904,"slate",0,K/2);for(let o of ne){let a=9.24*o;if(n(a,3.78,-1.02,10.48,7.24,13.72,11162688,"brick"),n(a,.92,-1.02,10.71,1.49,13.96,12104613,"stone"),n(a,7.43,-1.02,11.59,.36,14.85,15589574,"wood"),r(a,7.61,-1.02,11.64,5.05,14.92,4802904,"slate",0),De(t,3,a,4.15,5.84,2.97,1.73,3.46,15589574),e(a,0,-7.88,K,()=>De(t,3,0,4.15,0,2.97,1.73,3.46,15589574)),e(14.48*o,0,-1.02,o*K/2,()=>{De(t,3,0,4.15,0,3.39,2.02,3.46,15589574),t.face([[-7.38,7.61,.618],[7.38,7.61,.618],[0,12.63,.618]],11162688,"brick"),i&&(n(0,9.38,.61,1.99,1.61,.26,15589574,"wood"),n(0,9.38,.76,1.65,1.31,.12,3491157,"blind"))}),n(o*2.48,.86,10.15,1.97,1.14,.42,12104613,"stone"),n(o*1.82,2.19,10.39,.54,3.98,.87,13943976,"stone"),n(o*1.82,4.03,10.39,.8,.39,1.04,15589574,"stone"),s(o*4.62,7.82,10.66,0,12.52,10.66,.32,15855071,"wood"),dt(t,o*9.17,7.08,9.7,1.39),i){for(let c of ne)n(a+c*4.74,4.39,5.94,.72,5.73,.46,8469554,"brick"),n(a+c*4.74,7.02,5.94,.93,.41,.68,13943976,"stone"),n(o*14.72,4.38,-1.02+c*6.46,.23,6.23,.25,8554379,"metal"),s(o*15.1,7.65,-1.02+c*7.46,o*15.1,12.69,-1.02,.29,15589574,"wood");t.tree(15.47*o,.15,-12.56,8.19),t.tree(10.21*o,.15,-14.47,6.26),t.win(o*2.79,5.97,10,1.36,2.14,15589574)}}e(0,0,-11,K,()=>De(t,2,0,4.04,0,3.66,2.03,3.46,15589574)),n(0,4.35,10.54,5.36,.34,1.42,15589574,"stone"),r(0,4.52,10.54,1.44,1.12,5.38,13943976,"stone",0,K/2),t.face([[-4.53,7.83,10.64],[4.53,7.83,10.64],[0,12.43,10.64]],11162688,"brick"),e(0,9.16,10.69,0,()=>uh(t,0)),n(0,11.94,-.61,4.21,2.92,4.21,7815993,"wood"),n(0,13.32,-.61,4.74,.44,4.74,15855071,"wood");for(let o of ne)for(let a of ne)n(1.82*o,15.09,-.61+1.82*a,.45,3.18,.45,15589574,"wood"),i&&n(1.82*o,16.41,-.61+1.82*a,.71,.52,.71,15589574,"wood");n(0,16.78,-.61,4.92,.37,4.92,15589574,"wood"),r(0,16.97,-.61,5.43,3.67,5.43,4218454,"metal"),t.drum(0,15.14,-.61,2.28,1.93,14264652,"metal",1.1),i&&(t.drum(0,14.27,-.61,2.48,.25,14264652,"metal"),t.drum(0,16.26,-.61,.31,.76,3491157,"metal"),t.drum(0,21.67,-.61,.128,2.87,14264652,"metal"),n(1,22.46,-.61,2,1.17,.08,12921894),n(2.82,22.39,-.36,1.78,1.17,.08,8469554,"plain",-.29,0,-.076))}function ix(t){let{box:e,at:n,near:i,roof:s,drum:r}=t;pt(t,30,0,12,14.72),bt(t,0,12,13.5,29,14.81,15589574,"stone",5257526),e(0,14.91,-2.5,14.64,.37,30.13,15855071,"stone"),s(0,15.1,-3.27,28.63,4.37,15.45,4802904,"slate",0,K/2),t.face([[7.67,15.1,-17.63],[-7.67,15.1,-17.63],[0,19.44,-17.63]],15589574,"stone");for(let o of ne){let a=o*14.75;e(a,6.81,-2.2,16,13.29,17.6,10111289,"brick"),e(a,1.13,-2.2,16.33,1.89,17.96,12104613,"stone"),e(a,7.16,-2.2,16.24,.38,17.83,13943976,"stone"),e(a,13.24,-2.2,16.94,.63,18.59,15855071,"stone"),s(a,13.56,-2.2,17.05,3.32,18.83,6908021,"slate",3.4);for(let c of[4.37,10.28])De(t,4,a,c,6.6,3.47,2.27,3.32,13943976),n(a,c,-11,K,()=>De(t,4,0,0,0,3.47,2.27,3.32,13943976)),n(o*22.75,c,-2.2,o*K/2,()=>De(t,4,0,0,0,3.71,2.27,3.32,13943976)),n(o*6.75,c,-13.91,o*K/2,()=>t.win(0,0,0,2.59,3.61,13943976)),n(o*6.75,c,9.49,o*K/2,()=>t.win(0,0,0,2.68,3.61,13943976));if(dt(t,a,8.16,14.63,1.94),t.tree(o*21.68,.15,16.41,11.6),i){t.tree(o*23.44,.15,-17.14,10.88),t.tree(o*12.21,.15,-20.01,12.68);for(let c=0;c<5;c++){let l=a+o*(c-2)*3.47;e(l,7.38,6.76,.68,10.57,.41,8469554,"brick"),e(l,12.47,6.76,.92,.84,.64,15589574,"stone")}e(o*17.74,.19,20.48,20.46,.071,3.21,13289145,"pave"),dt(t,o*15.01,23.39,11.7,1.62),e(o*5.85,7.12,12.21,.69,13.86,.71,13943976,"stone"),t.win(o*4.18,3.64,12,2.36,4.51,7822403,5272458,3),e(o*1.72,3.12,12.3,.35,1.29,.45,16768149,"lit")}}for(let o of[4.37,10.28])n(0,o,-17,K,()=>De(t,3,0,0,0,3.91,2.64,3.42,13943976));De(t,3,0,9.47,12,4.22,2.6,5.59,7885374);for(let o of[-5.94,-2.39,2.39,5.94])if(e(o,.81,15.53,2.07,1.08,2.07,13943976,"stone"),r(o,7.48,15.53,1.55,12.26,15589574,"stone",1.19,16),e(o,13.5,15.53,2.1,.72,2.1,15855071,"stone"),i)for(let a of[1.32,1.66,12.73,13.14])r(o,a,15.53,a<2?1.94:1.69,.25,15855071,"stone",void 0,16);if(e(0,14.28,14.58,14.88,1.12,5.47,13943976,"stone"),e(0,14.94,14.58,15.34,.41,5.86,15855071,"stone"),s(0,15.14,14.58,5.87,4.37,15.45,15589574,"stone",0,K/2),!!i){for(let o of ne)t.beam(0,19.58,17.54,o*7.86,15.1,17.54,.38,15855071,"stone"),t.beam(0,18.88,17.56,o*6.42,15.23,17.56,.19,12104613,"stone");for(let o=-10;o<=10;o++)e(o*.72,14.51,17.42,.38,.49,.47,15855071,"stone");ln(t,0,16.83,17.54,5669752)}}function Lf(t,e,n,i,s,r,o){let{box:a,drum:c,near:l,beam:u}=t,h=e+s,f=n/2,d=o===6?1.17:1.68;for(let g=0;g<o;g++){let x=o===4?[-5.16,-2.43,2.43,5.16][g]:[-9.26,-5.67,-2.13,2.13,5.67,9.26][g],p=h-d;a(x,.719,p,d*1.31,.88,d*1.31,12827560,"stone"),c(x,i/2-.09,p,d,i-2.4,15589574,"stone",d*.81,16),a(x,i-1.39,p,d*1.34,.58,d*1.34,15855071,"stone"),l&&(c(x,1.23,p,d*1.21,.29,15855071,"stone",d*1.19,16),c(x,1.53,p,d*1.11,.33,13943976,"stone",d,16),c(x,i-1.98,p,d*.83,.55,13943976,"stone",d*1.17,16))}a(0,i-.56,e+s/2,n,1.12,s,13943976,"stone"),a(0,i+.14,e+s/2,n+.45,.29,s+.45,15855071,"stone"),t.roof(0,i+.29,e+s/2,s+.48,r,n+.63,6911620,"metal",0,K/2),t.face([[-f,i+.29,h+.29],[f,i+.29,h+.29],[0,i+.29+r,h+.29]],15589574,"stone");for(let g of ne)u(0,i+r+.36,h+.31,g*(f+.32),i+.29,h+.31,.37,15855071,"stone"),l&&(u(0,i+r-.21,h+.31,g*(f-1.47),i+.42,h+.31,.19,12104613,"stone"),a(g*(f-.41),.86,h+.42,.87,1.19,3.86,12102550,"stone"),a(g*(f-.41),1.51,h+.42,.98,.21,3.95,15589574,"stone"),t.win(g*(f-2.16),3.14,e,2.04,3.82,3491157,4086377,3),a(g*2.01,2.99,e+.22,.39,1.17,.46,16768149,"lit"),a(g*2.01,3.63,e+.22,.49,.19,.53,3491157,"metal"));if(l){for(let g=-10;g<=10;g++)a(g*n/22,i-.18,h+.076,n/42,.38,.34,15855071,"stone");ln(t,0,i+.93+.23*r,h+.28,6124673),a(0,4.18,e+.29,4,.44,.75,12104613,"stone"),a(0,4.48,e+.29,4.58,.24,.93,15855071,"stone")}}function vi(t,e,n,i){let{box:s,near:r}=t,o=n/e;for(let a of[i*.32,i*.71]){if(!r){s(0,a,.09,n*.81,i*.22,.234,6256257,"glass");continue}for(let c=0;c<e;c++){let l=(c-(e-1)/2)*o,u=o*.49;s(l,a,.069,u+.13,i*.245,.154,6510409,"metal"),s(l,a,.148,u-.13,i*.235,.084,5333361,"glass"),s(l,a,.21,.091,i*.24,.12,6903880,"metal"),s(l,a+i*.046,.214,u,.102,.13,7957593),s(l,a+i*.132,.15,u+.49,.31,.39,15855071,"stone"),s(l,a-i*.128,.15,u+.48,.29,.41,10721931,"stone")}}if(r)for(let a=0;a<=e;a++){let c=(a-e/2)*o;s(c,i/2,.14,.61,i-2.12,.43,15195858,"stone"),s(c,i-1.19,.17,.94,.52,.55,15855071,"stone"),s(c,1.97,.17,.91,.35,.58,13943976,"stone")}}function sx(t,e){let{drum:n,near:i,at:s,box:r}=t;if(n(0,e+.51,0,11.84,1.02,15589574,"stone",11.41,24),n(0,e+3.35,0,10.83,4.86,5399410,"glass",10.83,32),i)for(let a=0;a<16;a++)s(0,e+.99,0,a*K/8,()=>{r(0,2.29,5.433,.63,4.76,.64,15855071,"stone"),r(0,4.34,5.52,.87,.43,.77,15589574,"stone"),r(0,.28,5.52,.79,.58,.72,13943976,"stone")});n(0,e+5.73,0,11.81,.59,15589574,"stone",12.13,32),n(0,e+6.27,0,12.04,.52,15855071,"stone",11.82,32);let o=i?7:3;for(let a=0;a<o;a++){let c=a*1.41/o,l=(a+1)*1.41/o,u=5.69*Math.cos(c),h=5.69*Math.cos(l),f=e+6.52+6.07*Math.sin(c),d=e+6.52+6.07*Math.sin(l);if(n(0,(f+d)/2,0,2*u,d-f,14932936,"stone",2*h,32),i)for(let g=0;g<16;g++){let x=Math.cos(g*K/8),p=Math.sin(g*K/8);t.beam(x*u,f,p*u,x*h,d,p*h,.116,12236455,"metal")}}n(0,e+13.42,0,1.97,1.92,8554379,"metal",1.71,16),n(0,e+14.43,0,2.29,.32,15855071,"stone",2.19,16),n(0,e+14.99,0,1.95,.84,15589574,"stone",.41,16),i&&(n(0,e+16.09,0,.103,1.63,14264652,"metal"),t.ball(0,e+16.86,0,.37,.48,.37,14264652,"metal"))}function rx(t){let{box:e,near:n,at:i}=t;pt(t,20,0,10,14.94),bt(t,0,10,13.62,22.12,14.41,14735560,"stone"),Lf(t,10,13.19,12.53,5.12,3.31,4),e(0,14.51,-1.08,14.01,.58,22.65,15855071,"stone"),e(0,15.58,-.72,12.71,1.86,12.71,14143676,"stone"),e(0,16.58,-.72,13.43,.39,13.43,15855071,"stone"),i(0,16.67,-.72,0,()=>sx(t,0));for(let s of ne){let r=s*12.04;if(e(r,6.3,-2.57,10.46,12.3,14.62,14208960,"stone"),e(r,1.02,-2.57,10.66,1.73,15.26,11511708,"stone"),e(r,6.22,-2.57,10.66,.35,15.26,13943976,"stone"),e(r,12.15,-2.57,11.11,.61,15.42,15589574,"stone"),t.roof(r,12.46,-2.57,11.12,2.38,15.48,7439507,"metal",4.79),i(r,0,4.74,0,()=>vi(t,2,9.11,12.45)),i(r,0,-9.88,K,()=>vi(t,2,9.11,12.45)),i(s*17.27,0,-2.57,s*K/2,()=>vi(t,3,13.04,12.45)),dt(t,r,6.03,8.67),t.tree(s*13.51,.16,11.57,7.72),n){for(let o of[3.45,9.44])i(6.81*s,o,7.31,K*s/2,()=>t.win(0,0,0,2.54,4.06,13943976));t.tree(s*13.23,.16,-14.36,8.61),t.tree(s*10.37,.16,14.29,5.59),t.drum(s*8.79,2.84,17.64,.17,5.48,3491157,"metal"),t.drum(s*8.79,5.91,17.64,.62,.92,16768149,"lit",.78),t.drum(s*8.79,6.51,17.64,.94,.42,3491157,"metal",.16)}}i(0,0,-12.12,K,()=>vi(t,3,12.33,14.41)),n&&De(t,3,0,8.86,10,3.55,2.39,4.27,13943976)}function ox(t){let{box:e,at:n,near:i,beam:s}=t;pt(t,30,0,16,23.91),bt(t,0,16,21,35,16,14273974,"stone"),Lf(t,16,20.91,15.71,6.61,5.13,6),e(0,15.42,-1.5,22.13,1.16,36.14,15589574,"stone"),t.roof(0,16,-1.5,36.17,5.17,22.23,6781838,"metal",0,K/2),n(0,0,-19,K,()=>vi(t,5,19.65,16)),De(t,4,0,10.13,16,4.34,2.98,4.81,13943976);for(let r of ne){let o=r*17.24;e(o,8.06,-1.51,13.48,15.89,22,14142391,"stone"),e(o,1.07,-1.51,13.74,1.85,22.91,11117210,"stone"),e(o,15.42,-1.51,14.61,1.16,23.14,15589574,"stone"),n(o,0,9.49,0,()=>vi(t,3,12.39,16)),n(o,0,-12.51,K,()=>vi(t,3,12.39,16)),n(r*23.98,0,-1.51,r*K/2,()=>vi(t,4,19.79,16));for(let a of[-15.69,12.59])n(r*10.5,0,a,r*K/2,()=>vi(t,1,4.98,16));if(dt(t,o,11.38,11.91),t.tree(r*20.13,.15,17.44,11.79),i){t.tree(r*16.71,.15,22.26,8.6),t.tree(r*22.79,.15,-18.44,10.55),e(r*19.71,.19,25.82,15.52,.084,2.93,12104613,"pave");for(let a=0;a<17;a++){let c=a*2.09-18.21;Math.abs(c+1.51)>11.58&&s(0,21.23,c,r*11.09,16.06,c,.11,8554379,"metal")}}}t.roof(0,16,-1.51,49.12,5.24,23.19,6980248,"metal",0);for(let r of ne)if(n(r*24.62,0,-1.51,r*K/2,()=>{if(t.face([[-11.61,16,0],[11.61,16,0],[0,21.24,0]],13943976,"stone"),i){t.win(0,17.93,.12,5.04,1.91,7497046,5665932,5);for(let o of ne)s(0,21.31,.11,o*11.69,16,.11,.36,15855071,"stone")}}),i)for(let o=0;o<23;o++){let a=(o-11)*2.11;s(a,21.31,-1.51,a,16.03+Math.max(0,1-Math.abs(a)/11.1)*5.17,-1.51+r*11.6*Math.min(1,Math.abs(a)/11.1),.11,8554379,"metal")}if(e(0,21.28,-1.49,6.21,.3,3.94,8554379,"metal"),e(0,21.53,-1.49,5.92,.37,3.63,9681613,"glass"),i)for(let r=-3;r<=3;r++)e(r*.942,21.73,-1.49,.12,.12,3.75,8554379,"metal")}function ax(t){let{box:e,at:n,drum:i,near:s}=t;pt(t,10,0,5,6.43,!0),bt(t,0,5,6.9,10.1,5.29,8161173,"metal"),e(0,5.44,4.93,7.72,.46,2.45,3491157,"metal"),ln(t,0,5.46,6.19,2573941);for(let r of ne){n(3.45*r,0,-.54,r*K/2,()=>De(t,3,0,2.65,0,2.81,1.94,1.99,3491157));for(let o of[-7.93,7.93])i(r*7.94,1.94,o,3.14,3.62,8554379,"concrete",2.89,12),i(r*7.94,3.86,o,3.22,.35,3491157,"metal"),s&&(i(r*7.94,4.1,o,2.54,.23,8554379,"metal"),i(r*7.94,4.42,o,.92,.6,3491157,"metal"),i(r*7.94,4.84,o,.49,.24,12921894,"lit"));if(e(r*8.04,1.61,0,.74,2.95,14.19,11909042,"concrete"),e(r*8.04,3.08,0,.92,.24,14.19,3491157,"metal"),e(r*5.73,1.64,8.04,4.87,2.99,.71,12040625,"concrete"),e(r*5.73,3.11,8.04,5.08,.27,.92,3491157,"metal"),s){for(let o=-2;o<=2;o++)e(r*8.08,1.66,o*2.58,.98,3.04,.29,8554379,"metal");e(r*3.76,1.92,8.09,.73,3.43,.96,8554379,"metal"),e(r*3.76,3.72,8.09,.61,.38,.78,16768149,"lit")}}if(e(0,1.61,-8.04,14.19,2.95,.74,11909042,"concrete"),e(0,3.08,-8.04,14.19,.24,.92,3491157,"metal"),i(0,8.9,-.88,8.83,9.02,8753309,"concrete",6.12,8),i(0,13.42,-.88,7.05,.63,3491157,"metal",8.81,8),i(0,14.14,-.88,8.81,.95,12240845,"metal",10.17,8),i(0,15.36,-.88,9.87,1.79,1983063,"glass",10.46,16),i(0,16.36,-.88,10.77,.39,13355713,"metal",10.75,16),i(0,17.83,-.88,10.17,2.66,3166575,"glass",10.98,16),i(0,19.45,-.88,11.46,.71,5857909,"metal",11.13,16),i(0,19.88,-.88,10.88,.29,12104613,"concrete",10.88,16),!!s){n(0,0,-5.1,K,()=>De(t,2,0,2.67,0,2.96,2.14,1.94,3491157));for(let r=0;r<16;r++)n(0,0,-.88,r*K/8,()=>{t.beam(0,16.44,5.11,0,19.17,5.56,.123,8554379,"metal"),t.beam(0,14.46,4.98,0,16.26,5.27,.16,3491157,"metal"),r%2===0&&t.beam(0,4.61,4.48,0,13.33,3.21,.47,3491157,"metal"),r%4===0&&ln(t,0,10.22,3.98,2573941)});for(let r of ne)t.beam(r*4.68,3.19,-.74,r*3.46,11.36,-.74,.44,3491157,"metal"),t.drum(r*1.18,22.06,-2.13,.14,4.11,8554379,"metal"),t.drum(r*1.18,24.14,-2.13,.26,.21,12921894,"lit");t.hvac(2.84,20.02,.44,.87),i(-2.51,20.72,.77,.66,1.48,3491157,"metal"),i(-2.51,21.63,.77,.61,.69,15855071,"metal",2.77,12),i(-2.51,22.21,.77,.12,1.08,3491157,"metal")}}function cx(t){let{box:e,near:n,at:i}=t;pt(t,10,0,6,17.45),bt(t,0,6,4.02,13.88,5.33,12828080,"stone");for(let s of ne){e(s*5.27,2.73,-.94,6.52,5.18,13.88,7046288,"metal"),fr(t,s*5.19,6,5.07,4.11);for(let r of[-.9,-5.44])i(8.53*s,0,r,K*s/2,()=>t.win(0,2.71,0,3.41,2.61,3491157,4613755,3));i(s*9.22,0,2.41,K/2,()=>dt(t,0,0,3.21,.81)),t.hvac(s*5.54,15.98,-5.61,1.34)}e(0,5.36,-.41,17.92,.51,15.66,10267314,"metal"),e(0,5.29,7.38,17.93,.116,.13,12921894,"lit"),ln(t,0,5.43,7.49,12921894),e(0,10.67,-.93,17.08,10.23,13.81,4089215,"glass");for(let s=0;s<4;s++)i(0,0,-.93,s*K/2,()=>{let r=s%2?8.54:6.905,o=s%2?13.81:17.08;for(let a=0;a<3;a++){let c=7.26+a*3.34;if(e(0,c-1.51,r+.147,o+.42,.39,.39,10663099,"metal"),!!n){for(let l=-4;l<=4;l++)e(l*o/9,c,r+.148,o/9-.093,2.91,.158,5404814,"glass");e(0,c+.61,r+.24,o,.081,.112,10663099,"metal")}}if(n)for(let a=-4.5;a<=4.5;a++)e(a*o/9,10.59,r+.24,.096,10.23,.167,8554379,"metal")});at(t,0,15.8,-.93,17.08,13.81,12569295);for(let s of ne)if(e(s*3.61,16.21,.85,2.37,.56,6.29,8554379,"metal"),e(s*3.61,16.54,.85,2.19,.22,6.13,8366025,"glass"),n)for(let r=-2;r<=2;r++)e(s*3.61,16.67,.85+r*1.38,2.25,.079,.091,3491157,"metal");i(0,0,-7.88,K,()=>De(t,4,0,2.72,0,3.86,2.64,2.46,3491157))}function lx(t){let{box:e,at:n,near:i}=t;pt(t,20,-4,1,4.74),bt(t,-4,1,7.38,17.12,10.77,10377542,"brick"),at(t,-4,10.77,-7.56,7.38,17.12),e(-4,4.14,1.96,7.89,.41,2.54,3491157,"metal"),De(t,2,-4,7.07,1,3.14,2.46,2.61,13943976),n(-4,9.69,1.23,0,()=>uh(t,0));for(let[s,r,o,a]of[[-12.47,-6.17,9.56,11.55],[8.44,-10.53,17.5,9.43]]){e(s,4.44,r,o,8.6,a,11689544,"brick"),e(s,4.47,r,o+.16,.32,a+.21,13943976,"stone"),at(t,s,8.74,r,o,a),t.hvac(s,8.92,r);for(let c of[2.67,6.63])for(let l of ne)n(s,c,r+l*a/2,l<0?K:0,()=>De(t,s<0?3:5,0,0,0,s<0?2.78:3.14,2.04,2.39)),l<0==s<0&&n(s+l*o/2,c,r,l*K/2,()=>De(t,3,0,0,0,2.81,2.04,2.39))}n(-4,0,-16.12,K,()=>De(t,2,0,6.58,0,3.24,2.21,2.36)),e(9.14,.22,10.76,7.92,.16,12.86,12548442,"concrete"),e(9.14,.32,10.76,7.92,.075,9.81,7575381,"grass");for(let s of ne){if(t.drum(9.14+s*3.96,.228,10.76,12.86,.16,12548442,"concrete",12.86,28),t.drum(9.14+s*3.96,.313,10.76,9.81,.075,7575381,"grass",9.81,28),e(9.14,.367,10.76+3.88*s,13.65,.029,.104,15855071),e(9.14+6.77*s,.367,10.76,.104,.029,7.8,15855071),i){e(9.14+s*5.53,.367,10.76,.101,.028,3.79,15855071);for(let o of ne)e(9.14+s*6.14,.368,10.76+o*1.89,1.17,.031,.105,15855071);e(9.14+6.77*s,1.09,10.76,.08,1.44,2.25,11322819,"blind"),e(9.14+6.77*s,1.81,10.76,.13,.14,2.35,15855071)}let r=8.77+s*4.73;if(e(r,.223,-1.32,8.87,.14,6.15,s<0?5279148:12810594,"concrete"),e(r,.317,-1.32,.09,.051,5.89,15855071),i)for(let o of ne)e(r+o*4.03,.318,-1.32,.083,.053,5.71,15855071),e(r,.318,-1.32+o*2.81,8.13,.053,.089,15855071),t.drum(r,.911,-1.32+o*2.89,.087,1.27,8554379,"metal");i&&e(r,1.48,-1.32,.074,.1,5.86,15855071)}if(e(9.14,.36,10.76,.103,.034,7.79,15855071),dt(t,-12.68,1.12,7.38),!!i){for(let s of[4.57,8.88,14.15])t.tree(-15.53,.16,s,7.23);t.tree(2.14,.16,-2.45,5.34);for(let s of[6.36,10.34,13.88]){e(-10.23,1.07,s,1.04,.16,2.97,9855807,"wood");for(let r of ne)e(-10.23,.62,s+r*1.13,.87,.77,.23,3491157,"metal")}}}function hx(t){let{face:e,drum:n,near:i}=t,s=i?24:10,r=i?[[2,7.75],[6.21,6.03],[10,4.97],[14,4.36],[17.36,4.25],[21,4.59]]:[[2,7.75],[9,5.26],[16,4.27],[21,4.59]];n(0,.56,0,16.03,.82,6054758,"concrete",15.91,s),n(0,1.99,0,15.92,.31,11382438,"concrete",15.63,s);for(let o=0;o<s;o++){let a=o*2*K/s,c=(o+1)*2*K/s,l=(u,h,f)=>[u*Math.sin(f),h,u*Math.cos(f)];for(let u=0;u<r.length-1;u++){let[h,f]=r[u],[d,g]=r[u+1];e([l(f,h,a),l(f,h,c),l(g,d,c),l(g,d,a)],12697012,"concrete"),e([l(f-.26,h,c),l(f-.26,h,a),l(g-.26,d,a),l(g-.26,d,c)],5132371,"concrete")}e([l(4.59,21,a),l(4.59,21,c),l(4.33,21,c),l(4.33,21,a)],15855071,"stone"),i&&(t.beam(...l(7.46,.89,a),...l(7.33,1.89,(a+c)/2),.34,8554379,"concrete"),t.beam(...l(7.46,.89,c),...l(7.33,1.89,(a+c)/2),.34,8554379,"concrete"))}n(0,2.1,0,14.97,.15,3225662,"plain",14.97,s)}function ux(t){let{at:e,box:n,drum:i,near:s}=t;pt(t,20,0,9,6.68,!0),bt(t,0,9,12.21,9.34,6.86,10722443,"concrete"),at(t,0,6.86,4.33,12.21,9.34,12104613),n(0,4.43,9.93,4.05,.39,2.33,6318450,"metal");for(let r of ne)if(e(9.64*r,0,-9.43,0,()=>hx(t)),De(t,1,3.86*r,3.64,9,1,3.28,2.77,3491157),e(6.105*r,0,4.33,r*K/2,()=>De(t,2,0,3.64,0,3.92,3.11,2.77,3491157)),i(12.81*r,3.72,9.91,8.16,7.11,10857393,"metal",8.16,20),i(12.81*r,7.62,9.91,8.42,.81,14013643,"metal",3.11,20),i(12.81*r,8.06,9.91,2.07,.42,3491157,"metal"),!!s){t.hvac(2.87*r,7.04,4.41,1.43);for(let o of[.42,3.68,7.22])i(12.81*r,o,9.91,8.31,.23,3491157,"metal",8.31,20);for(let o of ne){let a=r*(11.94+o*.88);t.beam(a,1.66,-1.63,a,1.66,6.27,.59,8554379,"metal"),n(6.67*r,1.59,8.61+o,3.43,.61,.61,8550235,"metal"),n(3.82*r,1.1,14.66+o*2.86,.23,1.79,.29,14264652,"metal"),n(3.82*r,2.01,14.66+o*2.86,.26,.24,.32,16768149,"lit")}for(let o=0;o<10;o++)n(r*(5.71+o*1.44),.22,17.22,.58,.049,1.67,o%2?3491157:14264652,"plain",-.56)}if(s){e(0,0,-.34,K,()=>De(t,3,0,3.64,0,3.77,2.48,2.77,3491157)),t.rail(0,7.42,8.57,11.84,1.01,14264652);for(let r of ne)e(5.73*r,0,4.31,r*K/2,()=>t.rail(0,7.42,0,8.58,1.01,14264652))}}function et(t,e,n,i,s){let{near:r,box:o}=t,a=s==="ward",c=s==="school",l=Math.round(e/(a?2.45:3.27)),u=e/l,h=u*(c?.72:.51),f=i*(c?.55:.47);if(!r){if(a)o(0,i*n/2,.09,e-.41,n*i-1.03,.24,5862276,"curtain");else for(let d=0;d<n;d++)o(0,i*(d+.55),.09,e-.73,f,.24,5862276,"curtain");return}for(let d=0;d<n;d++){let g=i*(d+.55);if(a)o(0,g,.06,e,f+.26,.21,3491157,"metal"),o(0,g,.182,e-.11,f,.14,4876668,"curtain"),o(0,g-f/2-.24,.26,e+.19,.23,.66,15855071,"stone"),o(0,g+f/2+.28,.115,e,.33,.29,12962510,"metal");else for(let x=0;x<l;x++){let p=(x-(l-1)/2)*u;o(p,g,.061,h+.21,f+.21,.19,c?13943976:3491157,"metal"),o(p,g,.183,h,f,.105,c?4547191:5598073,"glass"),(!c||d===0)&&o(p,g+(c?.39:.12),.237,h,.102,.103,c?15589574:8554379,"metal"),o(p,g-f/2-.157,.205,h+.42,.16,.57,15855071,"stone",0,.068),c&&o(p,g,.236,.106,f,.119,15589574,"metal")}}if(a)for(let d=0;d<=l;d++)o((d-l/2)*u,i*n/2,.243,.114,i*n-.17,.087,8554379,"metal")}function fh(t,e,n,i){let{box:s,near:r}=t;s(0,4.68,e+i/2,n,.59,i,14276813,"concrete"),s(0,5.02,e+i/2,n+.22,.18,i+.27,15855071,"metal"),s(0,4.58,e+i,n+.07,.23,.13,11220787,"metal");for(let o of ne){let a=(n/2-.58)*o;s(a,2.29,e+i-.83,.45,4.26,.49,3491157,"metal"),r&&(s(a,.92,e+i-.83,.84,1.37,.82,13943976,"stone"),s(a*.75,4.36,e+i/2,.18,.082,i*.82,16768149,"lit"),t.win(2.42*o,2.44,e,1.73,3.55,3491157,5011846,2))}}function fx(t){let{box:e,at:n,near:i}=t;pt(t,20,0,8,8.93),bt(t,0,8,8.46,22.2,20.21,15328727,"plaster"),at(t,0,20.21,-3.1,8.46,22.2,15855071),fh(t,8,8.45,4.81),ho(t,0,17.31,8.12,3.83),n(0,5.09,8,0,()=>et(t,7.64,2,4.38,"clinic")),n(0,0,-14.2,K,()=>et(t,7.64,4,4.92,"clinic"));for(let s of ne){let r=10.74*s;e(r,8.74,-3.61,13.02,17.22,16,14868176,"plaster"),e(r,.69,-3.61,13.32,1.09,16.37,10853517,"stone"),at(t,r,17.35,-3.61,13.02,16,15855071),t.hvac(r,17.53,-3.61,1.74);for(let o of ne)n(r,0,-3.61+o*8,o>0?0:K,()=>et(t,12.77,4,4.24,"clinic"));if(n(s*17.25,0,-3.61,s*K/2,()=>et(t,15.78,4,4.24,"clinic")),e(s*4.3,10.04,6.27,.33,19.86,2.86,5468550,"curtain"),dt(t,r,5.69,10.77),e(r,.182,12.16,12.31,.092,7.61,8750211,"concrete"),dt(t,r,17.29,8.26,1.65),!!i){t.tree(s*15.77,.15,-15.44,8.22),t.tree(s*15.26,.15,7.29,6.28),t.tree(s*7.49,.15,7.04,4.89),e(s*4.46,10.16,7.98,.58,19.96,.44,15855071,"stone"),e(s*4.46,10.16,4.68,.58,19.96,.44,15855071,"stone");for(let o=0;o<3;o++)e(r-4.57+4.57*o,.239,12.15,2.58,.03,.15,15855071);for(let o=1;o<5;o++)e(s*4.45,o*4.32,6.24,.19,.24,3.22,8554379,"metal")}}i&&(t.hvac(0,20.39,-9.05),e(0,20.71,-4.46,2.12,.68,6.73,8554379,"metal"))}function Uf(t,e,n,i){let{drum:s,near:r}=t;if(s(e,.166,n,i,.077,11907239,"pave",i,32),s(e,.216,n,i-.88,.068,7894903,"concrete",i-.88,32),s(e,.259,n,i*.42,.117,13943976,"stone",i*.42,24),s(e,.338,n,i*.37,.104,7835728,"grass",i*.37,24),!!r)for(let o=0;o<10;o++){let a=o*K/5,c=e+Math.sin(a)*i*.13,l=n+Math.cos(a)*i*.13;t.ball(c,.71,l,1.51,1.33,1.64,o%2?6453584:6718015,"leaf"),t.box(e+Math.sin(a)*i*.34,.264,n+Math.cos(a)*i*.34,1.13,.04,.141,15855071,"plain",a)}}function dx(t){let{box:e,near:n,at:i}=t;pt(t,20,0,5,6.36),bt(t,0,5,8.5,9.25,31.32,14146255,"stone"),at(t,0,31.32,.375,8.5,9.25,15855071),fh(t,5,7.12,5.8);let s=[10.26,12.86,12.06,12.86];for(let r=0;r<4;r++)i(0,0,0,r*K/2,()=>{let o=s[r],a=(r===0?5:4.25)+o/2,c=r===0?-8:0,l=28.39;e(c,(l+.14)/2,a,7.67,l-.14,o,15131351,"stone"),e(c,l*.5,a+o/2+.216,2.73,l-1.2,.56,4089215,"curtain"),at(t,c,l,a,7.67,o,15855071),t.hvac(c,l+.18,a,1.51);for(let u of ne)e(c+u*1.87,l*.5,a+o/2+.26,1.01,l-.27,.84,15855071,"concrete"),i(c+u*3.835,0,a,u*K/2,()=>et(t,o-.61,7,4.02,"ward"));if(n){e(c,l+.52,a+2.94,2.81,.77,2.99,8554379,"metal");for(let u=1;u<7;u++)e(c,u*4.02,a+o/2+.49,2.76,.23,.22,3491157,"metal")}});e(-8,13.76,4.45,6.44,27.1,2.24,6522007,"curtain"),e(0,17.12,5.14,7.44,23.62,.53,3693426,"curtain"),ho(t,0,25.77,5.57,4.32);for(let r of ne){let o=r>0?5.41:-8.78;for(let a of ne){if(r>0&&a<0)continue;let c=10*a,l=r>0?3.11:9.94;e(c,3.88,o,11.6,7.49,l,13093056,"concrete"),at(t,c,7.63,o,11.6,l,12104613),i(c,0,o+r*l/2,r<0?K:0,()=>et(t,10.91,2,3.74,"ward")),n&&(i(a*15.8,0,o,a*K/2,()=>et(t,l-.73,2,3.74,"ward")),t.tree(a*15.7,.15,r<0?-16.38:8.7,5.65),t.hvac(c,7.81,o))}}if(Uf(t,8.69,13.37,12.67),dt(t,-13.27,16.98,7.44),n){for(let r of ne)t.tree(-15.53,.16,10.07+r*3.21,7.74);e(8.69,.258,18.16,8.65,.041,3.56,7894903,"concrete"),e(8.69,2.78,13.37,.16,4.91,.16,8554379,"metal"),e(8.69,5.24,13.37,.59,.25,.59,16768149,"lit")}}function px(t){let{box:e,near:n,at:i}=t;pt(t,20,0,2,5.43),bt(t,0,2,12.4,9.14,6.81,14998986,"stone"),fh(t,2,8.44,6.1),e(0,11.83,-2.91,12.4,9.37,6.29,5207434,"curtain");for(let s=0;s<=3;s++)e(0,7.05+s*3.24,-2.91,12.49,.52,6.78,15855071,"stone");ho(t,0,13.67,.67,3.26);for(let s of ne){let r=s*10.87,o=s>0?-.66:-2.83,a=s>0?18.72:30.04,c=s>0?5:7,l=c*3.97;e(r,(l+.13)/2,o,9.34,l-.13,a,14803158,"concrete"),at(t,r,l,o,9.34,a,15855071),t.hvac(r,l+.18,o+a*.23,1.74);for(let h of ne)i(r+h*4.67,0,o,K*h/2,()=>et(t,a-.93,c,3.97,"ward")),i(r,0,o+h*a/2,h<0?K:0,()=>{e(0,l*.49,.17,3.97,l-1.17,.43,5731720,"curtain");for(let f of ne)e(f*2.46,l*.5,.15,.95,l-.29,.72,15855071,"stone");if(n)for(let f=1;f<c;f++)e(0,f*3.97,.44,3.98,.24,.23,8554379,"metal")});let u=o-a*.22;e(r,l+1.17,u,5.11,2.43,6.71,12173507,"metal"),e(r,l+2.42,u,5.48,.29,7.19,15855071,"concrete"),n&&(t.tree(17.68*s,.16,10.33,5.71),t.tree(17.63*s,.16,-12.89,5.63),t.tree(s*2.68,.16,-12.14,7.48),e(r+s*2.61,l+1.26,u,.12,1.26,5.26,3491157,"blind"))}if(e(10.47,2.57,12.44,8.76,4.87,7.48,15328985,"stone"),at(t,10.47,5.01,12.44,8.76,7.48),i(10.47,0,16.18,0,()=>et(t,7.51,1,4.79,"ward")),dt(t,10.47,17.19,7.63),dt(t,-10.87,13.42,7.27),Uf(t,-5.38,14.67,9.89),!!n){for(let s of ne)i(10.47+4.38*s,0,12.44,K*s/2,()=>et(t,6.54,1,4.79,"ward"));t.hvac(10.47,5.19,12.44),t.tree(-14.55,.16,16.99,6.32)}}function Ms(t,e,n,i,s,r,o=0){let{box:a,at:c,near:l}=t,u=4.12,h=u*r+.36;a(e,h/2+.08,n,i,h-.16,s,10900803,"brick"),a(e,.64,n,i+.16,.97,s+.17,13943976,"stone"),at(t,e,h,n,i,s,14669252);for(let f of ne)c(e,0,n+f*s/2,f<0?K:0,()=>et(t,i-.57,r,u,"school")),(o===f||o===2)&&c(e+i*f/2,0,n,f*K/2,()=>et(t,s-.73,r,u,"school"));if(l){for(let f=1;f<r;f++)a(e,f*u+.11,n,i+.26,.21,s+.27,15192756,"stone");for(let f of ne)for(let d of ne)a(e+(i/2-.33)*f,h/2,n+d*(s/2+.025),.41,h-.73,.41,8469554,"brick");i>10&&t.hvac(e+i*.23,h+.18,n)}}function mx(t){let{box:e,beam:n,at:i,near:s}=t;pt(t,20,-5,2,5.84),bt(t,-5,2,7.64,18.35,9.79,11755079,"brick"),Ms(t,-13.49,-6.68,9.34,13.41,2,-1),Ms(t,7.79,-8.97,17.94,13.13,2,1),e(-5,4.46,3.57,7.54,.42,3.51,6314076,"metal"),De(t,2,-5,7.12,2,3.14,2.56,2.78,15589574),i(-5,0,-16.35,K,()=>De(t,2,0,5.07,0,2.94,2.07,4.21,15589574));let r=s?12:4;for(let a=0;a<r;a++){let c=a*8.44/r-4.22,l=c+8.44/r,u=12.22-.131*c*c,h=12.22-.131*l*l,f=Math.hypot(l-c,h-u),d=Math.atan2(h-u,l-c);e((c+l)/2-5,(u+h)/2,-7.2,f+.031,.37,19.46,7368562,"metal",0,0,d),e((c+l)/2-5,(u+h)/2,2.55,f+.038,.45,.22,15589574,"stone",0,0,d);let g=c-5,x=l-5;t.face([[g,9.68,2],[x,9.68,2],[x,h,2],[g,u,2]],11162688,"brick"),t.face([[x,9.68,-16.35],[g,9.68,-16.35],[g,u,-16.35],[x,h,-16.35]],11162688,"brick"),s&&e(g,u+.17,-7.2,.119,.108,19.42,8554379,"metal")}i(-5,10.37,2.23,0,()=>uh(t,0));for(let a of ne)e(-5+a*3.41,2.37,4.58,.36,4.26,.43,15589574,"stone"),dt(t,a<0?-13.48:7.59,a<0?1.24:-1.08,a<0?7.67:15.61);e(8.76,.239,10.41,16.83,.19,14.19,11836279,"stone"),e(8.76,.339,10.41,16.23,.097,13.58,14730653,"pave");let o=3438497;for(let a of ne){let c=8.91+5.73*a,l=10.51+3.73*a;e(c,3.19,l,2.85,.29,2.85,o,"metal");for(let h of ne)for(let f of ne)e(c+1.19*h,2.93,l+1.19*f,.16,5.14,.16,12921894,"metal");t.roof(c,5.49,l,3.38,1.47,3.38,o,"metal");let u=l-a*5.93;if(e(c,2,l-a*3.67,1.78,.15,5.31,o,"metal",0,-a*.541),!!s){for(let h of ne)n(c+h*.83,3.56,l-a*1.24,c+h*.83,.81,u,.24,6464964,"metal"),n(c+h*.88,3.33,l+a*1.19,c+h*.88,.37,l+a*2.34,.15,14264652,"metal");for(let h=0;h<5;h++)e(c,.78+h*.57,l+a*(2.24-h*.225),1.81,.14,.26,14264652,"metal");for(let h of ne)n(8.91+a*2.3,.39,10.51+h*1.56,8.91+a*2.3,4.36,10.51,.17,12921894,"metal");for(let h of ne)e(8.91+a*1.08+h*.62,2.89,10.51,.068,2.93,.068,3491157,"metal");e(8.91+a*1.08,1.41,10.51,1.51,.16,.88,o)}}if(s){e(8.91,4.36,10.51,5.12,.17,.17,12921894,"metal");for(let a of[6.14,11.32,16.16])t.tree(-15.27,.16,a,7.87);for(let a=0;a<3;a++){e(-10.14,.87,5.48+a*4.64,1.31,.24,3.26,12026949,"wood");for(let c of ne)e(-10.14,.53,5.48+a*4.64+c*1.19,1.25,.66,.32,3491157,"metal")}}}function gx(t){let{at:e,box:n,near:i}=t;pt(t,20,0,1,8.21),bt(t,0,1,8.48,17.93,16.22,10769981,"brick"),at(t,0,16.22,-7.965,8.48,17.93),n(0,4.78,3.07,9.61,.65,4.73,13943976,"stone"),n(0,4.47,5.44,9.81,.28,.32,3491157,"metal"),n(0,9.99,1.16,6.43,9.39,.38,4613497,"curtain"),e(0,0,-16.93,K,()=>et(t,7.44,4,3.94,"school")),Ms(t,-10.97,-9.83,13.46,10.71,3,-1),Ms(t,10.97,-9.83,13.46,10.71,3,1),e(-13.67,0,8.57,K/2,()=>Ms(t,0,0,16.97,8.64,3,2)),n(-13.67,4.61,-2.19,6.26,.42,4.63,8554379,"metal"),n(-13.67,.204,-2.19,6.41,.18,4.78,13945784,"pave"),n(9.27,.172,12.91,18.51,.117,12.94,7894903,"concrete"),n(-6.43,.189,4.26,6.02,.108,8.67,13682871,"pave");for(let s of ne)if(n(s*3.51,2.34,4.76,.58,4.47,.58,15589574,"stone"),n(s*3.41,10.06,1.22,.44,10.56,.64,14930620,"stone"),dt(t,s*8.77,-3.2,6.34),i&&(n(s*1.13,10.06,1.44,.117,9.32,.21,8554379,"metal"),e(4.24*s,0,-1.57,s*K/2,()=>et(t,4.67,4,3.9,"school")),t.hvac(s*1.91,16.4,-5.38,1.41),s===1))for(let r of[7.03,12.87,18.59])n(11.29,.248,r,12.01,.048,.11,15855071);for(let s=0;s<=4;s++)n(5.41+3.03*s,.256,12.8,.119,.049,11.64,15855071),i&&n(0,5.59+s*2.27,1.44,6.43,.1,.17,8554379,"metal");if(i){for(let s=0;s<3;s++)t.tree(8.23+s*4.08,.16,2.28,7.27);t.tree(-6.07,.16,14.17,7.11),n(0,4.43,4.57,4.87,.082,.41,16768149,"lit")}}function xx(t){let{box:e,drum:n,at:i,near:s}=t;pt(t,20,0,-5,4.21),bt(t,0,-5,7.24,13.84,15.31,11823695,"brick"),at(t,0,15.31,-11.92,7.24,13.84),i(0,4.52,-5,0,()=>et(t,6.77,2,4.12,"school")),i(0,0,-18.84,K,()=>et(t,6.53,3,4.41,"school")),e(0,4.29,-3.43,7.63,.49,3.62,12499367,"stone"),ln(t,0,14.07,-4.87,2573941),n(0,.195,6.57,18.59,.119,13420214,"pave",18.59,32),n(0,.251,6.57,14.61,.034,7967830,"grass",14.61,32),e(0,.273,6.57,21.64,.011,2.04,13682871,"pave");for(let r of ne){Ms(t,r*11.21,-12.64,15.18,9.53,3);let o=r>0?23.88:18.06;if(i(r*14.89,0,o/2-7.85,K/2*r,()=>Ms(t,0,0,o,7.8,3,-r)),dt(t,r*8.16,-6.65,4.87),i(r*18.8,0,-12.64,r*K/2,()=>{if(e(0,6.29,.22,3.18,10.96,.54,5403528,"curtain"),s){for(let a of ne)e(a*1.77,6.31,.19,.39,11.45,.68,15589574,"stone");for(let a=0;a<5;a++)e(0,1.39+2.45*a,.54,3.25,.24,.21,8554379,"metal")}}),e(2.93*r,2.37,-2.23,.38,4.15,.41,3491157,"metal"),!!s){for(let a of[-2.49,10.92])t.tree(r*8.49,.15,a,5.61);for(let a of ne){e(5.82*r,.83,6.57+a*7.26,2.82,.18,.77,9920060,"wood",r*a*.61);for(let c of ne)e(5.82*r+.79*c,.47,6.57+a*7.26-.56*c*r*a,.27,.67,.32,3491157,"metal")}}}if(e(-11.48,.176,15.23,12.83,.088,7.59,8223349,"concrete"),s)for(let r=0;r<5;r++)e(-17.51+r*3.01,.239,15.27,.094,.046,6.64,15855071)}function _x(t){let{box:e,at:n,near:i}=t;pt(t,10,0,3,5.38,!0),bt(t,0,3,5.43,11.74,10.27,15328216,"stone",3491157),e(0,10.32,2.85,6.1,.49,1.12,15855071,"stone"),e(0,9.94,-2.94,5.42,.69,10.46,7829369,"concrete"),e(0,10.15,-8.67,5.63,.59,.54,15589574,"stone"),e(0,10.32,-2.94,5.29,.12,10.74,7829369,"concrete"),De(t,2,0,6.46,3,2.22,1.44,2.36,3491157),n(0,0,-8.74,K,()=>et(t,4.68,2,4.69,"clinic")),ln(t,0,8.86,3.09,2573941),e(0,4.46,3.7,5.64,.47,2.11,15589574,"stone"),e(0,4.38,4.71,5.31,.23,.19,2573941,"metal");for(let s of ne){let r=5.81*s;e(r,4.63,-3.09,6.19,8.99,10.44,11162688,"brick"),e(r,4.61,-3.09,6.49,.24,10.81,15589574,"stone"),e(r,.73,-3.09,6.47,1.18,10.79,12827042,"stone"),at(t,r,9.13,-3.09,6.19,10.44);for(let o of[2.91,6.93])De(t,2,r,o,2.13,2.53,1.44,2.09,3491157),n(r,o,-8.31,K,()=>De(t,2,0,0,0,2.53,1.44,2.08,3491157)),n(s*8.905,o,-3.09,s*K/2,()=>De(t,3,0,0,0,2.84,1.51,2.09,3491157));if(e(s*2.42,2.2,4.34,.41,4.13,.52,15589574,"stone"),dt(t,r,3.31,5.02,.99),!!i){e(s*2.42,.64,4.34,.65,.92,.74,12104613,"stone"),e(s*2.42,4.02,4.34,.74,.41,.83,15855071,"stone"),e(s*1.83,2.87,3.13,.29,.96,.31,16768149,"lit"),e(s*8.79,4.66,1.66,.35,8.9,.31,8554379,"metal");for(let o=0;o<3;o++)e(s*(3.15+o*2.94),.158,7.08,.11,.049,4.89,15855071)}}if(t.hvac(-5.92,9.31,-4.11,1.26),!!i){for(let s of[-5.71,-1.65])t.drum(5.18,9.89,s,.45,1.23,8554379,"metal"),t.drum(5.18,10.49,s,.67,.14,3491157,"metal");t.drum(-8.98,3.76,4.61,.112,7.22,8554379,"metal"),e(-7.93,6.73,4.61,2.09,1.11,.08,2573941),e(-7.93,6.42,4.61,2.09,.11,.12,15855071)}}function bx(t){let{box:e,at:n,near:i}=t;if(pt(t,10,0,3,4.36,!0),bt(t,0,3,4.42,11.02,13.82,8818581,"metal",3491157),e(0,8.97,3.03,3.41,8.91,.27,3166572,"curtain"),e(0,4.31,3.84,4.76,.33,2.06,15855071,"metal"),e(0,13.92,-2.51,4.58,.26,11.23,15855071,"stone"),ln(t,0,10.82,3.24,2573941),e(-5.48,6.65,-1.36,6.54,13.05,14.13,14211539,"concrete"),e(5.53,4.52,-4.46,6.64,8.77,8.18,12699333,"metal"),at(t,-5.48,13.18,-1.36,6.54,14.13,15855071),at(t,5.53,8.91,-4.46,6.64,8.18,15855071),n(-5.48,0,5.705,0,()=>{if(e(0,8.55,.28,5.42,7.02,.87,4089472,"curtain"),e(0,4.99,.33,5.68,.47,1.02,15855071,"concrete"),e(0,12.22,.33,5.68,.47,1.02,15855071,"concrete"),t.win(0,2.6,0,4.54,1.32,3491157,4351360,3),i){e(0,8.59,.73,5.49,.32,.19,3491157,"metal");for(let s=-1;s<=1;s++)e(s*1.29,8.59,.74,.09,6.63,.18,8554379,"metal")}}),n(-8.75,0,-1.36,-K/2,()=>et(t,12.81,3,4.21,"ward")),n(-5.48,0,-8.425,K,()=>et(t,5.96,3,4.21,"clinic")),n(5.53,0,-.37,0,()=>et(t,6.22,2,4.21,"ward")),n(5.53,0,-8.55,K,()=>et(t,6.22,2,4.21,"ward")),n(8.85,0,-4.46,K/2,()=>et(t,7.57,2,4.21,"ward")),n(0,0,-8.02,K,()=>et(t,4.07,3,4.21,"clinic")),t.hvac(-5.69,13.36,-4.89,1.51),t.hvac(5.36,9.09,-5.91,1.12),dt(t,-5.66,7.04,5.06),dt(t,8.44,8.86,1.96),!!i){e(0,9.04,3.21,.11,8.94,.19,8554379,"metal");for(let s=0;s<3;s++)e(2.71+s*3.06,.168,4.83,.107,.056,5.54,15855071);for(let s of ne)t.drum(4.99+s*1.42,9.65,-2.77,.87,1.14,8554379,"metal"),t.drum(4.99+s*1.42,10.27,-2.77,1.08,.12,3491157,"metal"),e(s*1.74,2.74,3.14,.21,1.35,.29,16768149,"lit"),t.beam(s*1.91,3.34,3.12,s*1.91,4.18,4.71,.15,8554379,"metal");e(-5.48,13.57,1.91,3.92,.43,2.29,8554379,"metal"),e(-5.48,13.81,1.91,3.61,.21,2.09,6849434,"glass")}}function yx(t){let{box:e,at:n,near:i}=t;pt(t,10,0,4,16.94),bt(t,0,4,3.61,11.92,9.41,11162688,"brick",8469554),e(0,4.36,4.48,3.77,.45,1.44,15589574,"stone");for(let r of ne)e(r*5.39,4.79,-2,7.17,9.28,11.76,11162688,"brick"),fr(t,r*5.11,3.88,5.42,4.27),De(t,3,r*5.38,7.08,3.88,2.12,1.15,1.91,13943976),n(r*8.975,0,-2,r*K/2,()=>{De(t,4,0,7.19,0,2.44,1.25,2.11,15589574),De(t,2,0,2.97,0,4.91,1.72,1.42,3491157)}),e(r*8.48,4.74,4.03,.86,9.21,.52,9848117,"brick"),e(r*8.48,1.01,4.06,.91,1.49,.65,12104613,"stone"),e(r*1.67,4.77,4.11,.41,9.17,.51,15589574,"stone"),i&&(t.hvac(5.22*r,9.61,-4.32,.96),t.drum(r*1.81,1,5.65,.33,1.49,14264652,"metal"),t.drum(r*1.81,1.44,5.65,.35,.29,3491157,"metal"));e(0,5.19,-2,18.21,.29,12.92,15589574,"stone"),at(t,0,9.43,-2,17.95,11.76);let s=i?12:4;for(let r=0;r<s;r++){let o=r*9.92/s-4.96,a=o+9.92/s,c=11.53-.054*o*o,l=11.53-.054*a*a,u=Math.atan2(l-c,a-o);e((o+a)/2,(c+l)/2,4.23,Math.hypot(l-c,a-o)+.038,.36,.86,15589574,"stone",0,0,u),t.face([[o,9.55,4.42],[a,9.55,4.42],[a,l,4.42],[o,c,4.42]],11162688,"brick"),t.face([[a,9.55,3.94],[o,9.55,3.94],[o,c,3.94],[a,l,3.94]],11162688,"brick")}if(e(0,8.91,4.19,3.58,2.66,.53,11162688,"brick"),e(0,6.56,4.14,2.61,1.61,.38,3491157,"blind"),ln(t,0,9.46,4.53,12921894),n(0,0,-7.88,K,()=>et(t,16.94,2,4.41,"school")),!!i)for(let r of ne)t.drum(r*.58,10.31,-.59,.43,1.47,8554379,"metal"),t.drum(r*.58,11.03,-.59,.56,.17,3491157,"metal")}function vx(t){let{at:e,near:n,box:i}=t;pt(t,10,0,0,4.45,!0),bt(t,0,0,4.73,8.85,11.29,11162688,"brick",7352618),at(t,0,11.29,-4.425,4.73,8.85),i(0,4.31,.53,4.73,.36,1.87,15589574,"stone"),t.win(0,6.32,0,2.59,2.58,13943976,4613507,3),ln(t,0,9.51,.1,12921894),i(-5.91,3.02,-.59,6.94,5.77,15.58,11162688,"brick"),at(t,-5.91,5.91,-.59,6.94,15.58),e(-2.44,0,3.22,K/2,()=>{for(let s of ne)fr(t,s*1.94,0,3.02,4.12)}),i(-5.91,7.07,5.33,6.12,2.81,3.67,11162688,"brick"),t.roof(-5.91,8.47,5.33,6.75,1.49,4.35,4802904,"slate",0),De(t,2,-5.91,7.25,7.18,2.56,1.66,1.57,13943976),De(t,2,-5.91,3.27,7.2,2.78,1.84,2.08,13943976),i(5.87,4.16,-4.57,7.01,8.05,7.44,10769724,"brick"),at(t,5.87,8.19,-4.57,7.01,7.44);for(let s of[2.38,6.19])t.win(5.87,s,-.85,5.99,2.03,13943976,4547186,5),i(5.87,s+1.14,-.63,6.31,.25,.48,15589574,"stone");if(e(9.375,0,-4.57,K/2,()=>et(t,6.52,2,3.97,"school")),e(-9.38,0,-.59,-K/2,()=>et(t,14.43,1,5.76,"school")),e(-5.91,0,-8.38,K,()=>et(t,6.19,1,5.58,"school")),e(0,0,-8.85,K,()=>et(t,4.33,2,4.96,"clinic")),e(5.87,0,-8.29,K,()=>et(t,6.53,2,3.97,"school")),dt(t,-5.91,8.41,5.84),dt(t,5.91,8.41,5.76),!!n){for(let s of[3.38,6.08,8.78])i(s,.175,3.04,.117,.057,6.51,15855071);t.hvac(6.16,8.37,-5.94),t.hvac(-6.19,6.09,-4.78),t.drum(0,12.17,-1.91,.52,1.42,3491157,"metal"),t.drum(0,13.09,-1.91,.53,.68,8554379,"metal",2.18),t.drum(0,13.82,-1.91,.094,1.09,3491157,"metal")}}function Vi(t,e,n,i,s,r,o=!0){let{box:a,at:c,near:l}=t;a(e,r/2+.08,n,i,r-.16,s,10113086,"brick"),a(e,r,n,i+.49,.43,s+.49,15589574,"stone"),o?t.roof(e,r+.22,n,i+.61,Math.min(3.21,s*.36),s+.61,6117984,"slate",1.94):a(e,r+.26,n,i-.61,.22,s-.61,6578534,"concrete");for(let u=0;u<4;u++){let h=(u%2?s:i)-1.29,f=u%2?i:s;c(e,0,n,u*K/2,()=>{let d=f*.5;if(!l){a(0,r*.53,d+.072,h,r*.62,.19,7954003,"curtain");return}let g=Math.round(h/3.32),x=r>10?3:2;for(let p=0;p<x;p++){let m=r*(p+.55)/x;a(0,m,d+.105,h,r*.57/x,.22,5268083,"curtain"),a(0,m-r*.285/x,d+.26,h+.83,.23,.46,13943976,"stone")}for(let p=0;p<=g;p++)a(h*(p/g-.5),r*.5,d+.144,h*.31/g,r-.34,.38,10309693,"brick")})}}function dh(t,e,n,i,s){bt(t,0,e,i,s,n,10769724,"brick",7360568),t.box(0,n,e-s/2,i+.47,.43,s+.47,15589574,"stone"),t.roof(0,n+.22,e-s/2,s+.62,3.43,i+.62,4802904,"slate",0,K/2),t.face([[-i/2,n+.22,e+.36],[i/2,n+.22,e+.36],[0,n+3.63,e+.36]],15589574,"stone"),De(t,2,0,n*.69,e,i*.41,2.26,3.01,15589574),t.at(0,0,e-s,K,()=>et(t,i-.94,2,n/2,"school"));for(let r of ne)t.box(r*(i*.5-.52),n*.5,e+.41,.83,n-.44,.98,15589574,"stone"),t.box(r*2.14,2.32,e+1.85,.56,4.27,.61,15589574,"stone");t.box(0,4.58,e+1.18,5.89,.41,2.68,15589574,"stone"),t.roof(0,4.78,e+1.18,2.79,1.27,5.93,13943976,"stone",0,K/2),t.near&&ln(t,0,n+1.34,e+.44,2573941)}function Mx(t){pt(t,30,0,-6,5.71),dh(t,-6,11.61,10.51,18.39);for(let n of ne)if(Vi(t,n*12.62,-17.31,14.73,11.11,9.48),t.box(n*10.68,.196,4.67,15.58,.12,3.43,13287858,"pave"),t.box(n*18.77,.199,-3.49,3.16,.12,13.57,13287858,"pave"),dt(t,n*12.13,-9.83,8.18),t.tree(n*8.01,.16,-5.34,8.12),!!t.near){for(let i of[-19.45,-11.88,3.37])t.tree(n*24.36,.16,i,8.72);for(let i=0;i<4;i++)t.tree(n*6.46,.16,8.57+i*5.17,7.24);t.box(n*2.09,2.83,-5.78,.29,.73,.39,16768149,"lit")}for(let n of ne)t.at(5.255*n,0,-8.97,n*K/2,()=>et(t,4.83,2,5.54,"school"));t.box(-17.88,4.54,15.19,16.91,8.79,11.57,13217420,"stone");let e=t.near?12:4;for(let n=0;n<e;n++){let i=n*13.19/e-6.595,s=i+13.19/e,r=12.09-.069*i*i,o=12.09-.069*s*s;t.box(-17.88,(r+o)/2,15.19+(i+s)/2,17.73,.36,Math.hypot(o-r,s-i)+.05,7695975,"metal",0,-Math.atan2(o-r,s-i));for(let a of ne){let c=-17.88+8.47*a,l=[[c,8.91,15.19+i],[c,r,15.19+i],[c,o,15.19+s],[c,8.91,15.19+s]];t.face(a<0?l.reverse():l,15589574,"stone")}}for(let n=-2;n<=2;n++)t.drum(-17.88+3.49*n,4.53,22.27,1.06,8.57,15589574,"stone",.83,8);t.box(-17.88,8.84,21.76,17.71,.58,3.21,15855071,"stone"),De(t,4,-17.88,4.51,20.99,3.51,1.92,5.03),t.at(-17.88,0,9.41,K,()=>et(t,15.61,2,4.44,"school"));for(let n of ne)t.at(-17.88+8.455*n,0,15.19,n*K/2,()=>et(t,10.51,2,4.44,"school"));if(t.at(18.64,0,15.61,K/2,()=>Vi(t,0,0,19.02,12.27,11.11)),t.box(0,.178,26.65,24.71,.119,5.31,7763829,"concrete"),t.near)for(let n of ne)for(let i=0;i<4;i++)t.box(n*(3.33+i*2.91),.259,26.68,.117,.057,4.97,15855071)}function Sx(t){let{box:e,at:n,near:i}=t;pt(t,30,0,-12,6.91),dh(t,-12,15.11,12.67,14.89);for(let s of ne){Vi(t,s*16.46,-21.15,20.22,9.98,11.71),n(s*6.335,0,-14.09,s*K/2,()=>et(t,3.63,3,4.91,"school")),n(s*21.62,0,-4.43,s*K/2,()=>Vi(t,0,0,23.41,9.88,11.71)),Vi(t,s*17.08,21.17,19.03,10.43,11.71),n(s*21.62,0,11.65,s*K/2,()=>Vi(t,0,0,9.48,9.91,8.19)),e(s*14.18,.211,1.21,3.87,.114,28.27,14207155,"pave");for(let r of[-10.81,13.21])e(s*7.76,.221,r,8.84,.11,3.97,14207155,"pave");for(let r of[-7.21,8.49])t.tree(s*10.61,.16,r,6.73);if(i){for(let r of[-14.14,10.33,17.24])e(s*21.62,6.56,r,10.53,12.86,5.59,12290921,"brick"),t.roof(s*21.62,13.01,r,11.06,2.69,6.16,4802904,"slate",0,0),n(s*16.35,0,r,-s*K/2,()=>et(t,5.17,3,4.24,"clinic"));for(let r=0;r<3;r++)e(s*(4.11+.69*r),7.37,-11.42,.41,14.22,.62,15589574,"stone")}}}function wx(t){let{box:e,at:n,near:i,drum:s}=t;pt(t,30,-4,-4,5.34),n(-4,0,0,0,()=>dh(t,-4,12.59,9.43,12.24));for(let r of ne)n(-4+4.715*r,0,-10.21,K*r/2,()=>et(t,10.94,3,4.07,"school"));for(let[r,o]of[[-16.49,12.64],[-16.49,-15.62]]){for(let a of ne)Vi(t,r,o+a*8.62,19.09,5.24,8.82),n(r+7.07*a,0,o,K*a/2,()=>Vi(t,0,0,11.97,4.96,8.82)),e(r+7.11*a,5.41,o+8.68*a,5.31,10.48,5.43,10308664,"brick"),t.roof(r+7.11*a,10.66,o+8.68*a,5.74,2.83,5.74,4802904,"slate"),i&&t.tree(r+a*2.41,.16,o,6.16);i&&(t.drum(r+7.11,14.57,o+8.68,.107,3.71,3491157,"metal"),e(r+8.31,15.79,o+8.68,2.41,1.19,.06,12921894))}for(let[r,o,a]of[[-13.59,21.41,26.12],[14.43,14.72,22.84]]){let c=o/2,l=14.32,u=(a-o)/2;e(l,.203,r,2*u,.109,o,12017746,"concrete");for(let f of ne)s(l+u*f,.207,r,o,.112,12017746,"concrete",o,24);e(l,.282,r,a*.67,.089,o*.57,7443541,"grass"),e(l,.346,r,.13,.065,o*.54,15855071);for(let f of ne)e(l+f*a*.32,.346,r,.113,.065,o*.54,15855071),e(l,.346,r+f*o*.27,a*.644,.065,.124,15855071),i&&e(l+f*a*.32,1.12,r,.18,1.59,3.42,12174018,"blind");if(r>0)continue;let h=i?16:6;for(let f of ne){e(l,3.13,r+f*c,u*2,5.98,2.74,8554379,"metal"),e(l,6.26,r+f*c,u*2,.47,3.48,15855071,"metal");for(let d=0;d<h;d++){let g=((d+.5)/h-.5)*K+f*K/2,x=(c+1.53)*2*Math.tan(K/(2*h));n(l+f*u+Math.sin(g)*c,0,r+Math.cos(g)*c,g,()=>{e(0,3.13,0,x,5.98,2.74,5464690,"metal"),e(0,6.26,0,x+.09,.47,3.48,15855071,"metal"),i&&(e(0,3.04,1.44,.46,5.81,.55,15855071,"stone"),e(0,3.73,1.39,x,2.31,.12,4548483,"glass"),e(0,3.55,-1.86,x*.83,4.63,1.51,9323838,"metal",0,-.41))})}}}if(e(11.84,.207,1.88,30.87,.087,3.98,13156012,"pave"),i)for(let r of[3.62,13.61,24.21])t.tree(r,.16,25.76,7.61)}function Ex(t){let{at:e,box:n,drum:i,near:s,face:r}=t;pt(t,30,0,0,6.46),bt(t,0,0,9.16,11.88,6.74,12176341,"metal"),n(0,4.92,1.53,10.37,.68,4.77,15855071,"metal");let o=s?13:7;for(let l of ne)for(let u=0;u<o;u++){let h=l*(.72+2.26*(u+.5)/o),f=9.58+3.17*(1-u/o),d=2*Math.tan(1.13/o);e(Math.sin(h)*21.37,0,Math.cos(h)*21.37,h,()=>{if(n(0,f/2+.08,0,25.63*d,f-.16,7.95,4154750,"curtain"),n(0,f,0,26.26*d,.74,9.31,15855071,"metal"),s){for(let g=0;g<3;g++)n(0,f*(g+.14)/3,0,26.11*d,.73,8.86,13951723,"metal");n(0,f/2,4.11,.26,f,.39,8554379,"metal"),u%4===1&&t.hvac(0,f+.37,0)}})}for(let l of ne){let u=l*.79;e(21.3*Math.sin(u),0,21.3*Math.cos(u),u,()=>{n(0,9.21,0,3.43,17.92,6.29,5866404,"curtain");for(let h of ne)t.beam(h*2.71,.18,2.89,h*1.81,18.59,2.89,.64,15855071,"metal"),n(h*1.81,15.33,0,.45,5.94,6.11,15855071,"metal");n(0,18.38,0,4.25,.65,6.67,15855071,"metal")})}let a=[[5.91,6.61,-5.31],[9.44,5.04,-5.71],[19.42,3.47,-6.86],[28.54,2.94,-8.44],[34.35,2.34,-9.46]],c=s?24:10;for(let l=0;l<c;l++)for(let u=1;u<a.length;u++){let h=(p,m)=>{let[S,w,_]=a[p],E=m*2*K/c;return[w*Math.sin(E),S+.19*w*Math.cos(E),_+.84*w*Math.cos(E)]},f=h(u-1,l),d=h(u-1,l+1),g=h(u,l+1),x=h(u,l);r([f,d,g,x],4488362,"curtain"),l%(s?4:2)===0&&t.beam(...f,...x,.62,15855071,"metal"),u===a.length-1&&r([x,g,[0,34.35,-9.46]],15855071,"metal")}for(let l of ne){let u=l*11.19;if(i(u,.271,11.34,9.23,.29,15855071,"stone",9.23,24),i(u,.43,11.34,8.44,.23,3380410,"pool",8.44,24),i(u,1.57,11.34,1.07,2.21,10668238,"metal",.31),n(u,.226,22.26,15.91,.095,3.17,14012351,"pave"),!!s){for(let h of[-8.11,-1.84,5.14])t.tree(l*12.52,.16,h,7.46);for(let h=0;h<8;h++){let f=h*K/4;i(u+Math.sin(f)*3.32,.94,11.34+Math.cos(f)*3.32,.21,1.12,9619944,"lit",.12,6)}n(l*3.41,2.34,3.03,.44,4.61,.44,15855071,"metal"),t.win(l*2.96,2.47,0,2.56,3.88,8554379,5339298,2),n(l*11.41,5.04,-5.49,14.19,.65,4.01,15855071,"metal"),n(l*11.41,7.96,-5.49,14.19,.65,4.01,15855071,"metal"),n(l*11.41,6.52,-5.49,14.09,2.37,3.57,5273750,"curtain");for(let h of[7.64,15.21])n(l*h,2.44,-5.49,.85,4.61,1.07,15855071,"concrete")}}s&&i(0,34.78,-9.46,.38,1.48,12921894,"lit")}var Nf={"services:0:0":J2,"services:0:2":$2,"services:1:0":Q2,"services:1:2":k2,"services:2:0":ex,"services:2:2":tx,"services:3:0":nx,"services:4:0":ix,"normal:city_hall":rx,"normal:museum":ox,"services:0:4":ax,"services:1:4":cx,"services:3:2":lx,"services:5:3":ux,"services:2:1":fx,"services:2:3":dx,"services:2:4":px,"services:3:1":mx,"services:3:3":gx,"services:3:4":xx,"services:0:1":_x,"services:0:3":bx,"services:1:1":yx,"services:1:3":vx,"services:4:1":Mx,"services:4:2":Sx,"services:4:3":wx,"services:4:4":Ex};var yt=Math.PI,St=[-1,1];function Hi(t,e=4543326){let{box:n,near:i,win:s,tree:r}=t;if(n(0,.068,0,39.6,.136,39.6,12827564,"pave"),n(0,.185,14.1,5.4,.155,11.38,14866115,"stone"),!t.open&&(n(0,2.18,0,19.04,4.36,17,e,"stone"),s(0,1.77,8.52,2.5,3.03,11897434,3295575),i))for(let o of St)n(o*.32,1.61,8.76,.086,.78,.155,11897434,"metal");for(let o of St)if(n(15.6*o,.24,15,6.58,.27,7.44,7967830,"grass"),n(15.6*o,.44,-16.5,6.5,.63,4.9,5864504,"leaf"),r(o*15.3,.33,15.2,o>0?6.7:5.2),r(o*15.72,.35,-16.4,6.9),!!i){s(o*5.87,2.15,8.52,6,3.35,11845057,5601425,4),t.at(o*9.52,0,0,o*yt/2,()=>s(0,2.14,0,15,3.41,11845057,5601425,8)),t.at(0,0,-8.5,yt,()=>s(o*4.85,2.14,0,7.8,3.23,11845057,5601425,4)),n(o*2.7,2.14,10.8,.29,4.08,.29,e,"metal");for(let a=0;a<3;a++)n(o*3.47,.65,13.3+2.42*a,.28,1.05,.28,4543326,"metal"),n(o*3.47,1.14,13.3+2.42*a,.291,.21,.291,16768418,"lit");for(let a=0;a<5;a++)t.ball(o*(12.67+a*1.23),.91,17.92,1.86,1.44,1.82,a%2?7508297:5864504)}for(let o of St)if(t.near){n(o*8.46,.31,16.9,5.48,.48,1.44,13748149,"stone"),n(o*8.46,.64,16.9,5.24,.42,1.26,5864504,"leaf"),n(o*17.77,.28,-1.7,1.62,.45,23.48,6784332,"grass");for(let a of[-7,6])t.tree(o*17.54,.48,a,4.35);for(let a=0;a<4;a++)t.ball(o*(6.38+a*1.34),.84,16.82,1.81,1.4,1.7,a%2?7706693:5271611)}n(0,4.38,0,20,.36,18.1,15328986,"concrete"),n(0,3.87,10,6.38,.29,3.8,e,"metal"),n(0,3.7,11.42,5.5,.09,.16,16768688,"lit")}function Ss(t,e,n,i,s,r,o=15328986){t.box(e,n,i,s,.3,r,8554890,"concrete");for(let a of St)t.box(e+a*s/2,n+.3,i,.25,.71,r+.2,o),t.box(e,n+.3,i+a*r/2,s,.71,.25,o)}function Tx(t){Hi(t);let{box:e,near:n}=t,i=3.35,s=16,r=4.5,o=r+s*i;e(0,r+s*i/2,0,21.3,s*i,18.9,5601425,"curtain");for(let a=0;a<4;a++)t.at(0,0,0,a*yt/2,()=>{let c=a%2?10.69:9.49,l=a%2?18.9:21.3;e(0,r+s*i/2,c,7.02,s*i,.64,4613245,"curtain");for(let u of St)if(e(u*3.72,r+s*i/2,c+.32,.42,s*i,.88,a%2?2899018:15328986,"metal"),n){for(let h=1;h<=3;h++)e(u*h,r+s*i/2,c+.35,.095,s*i,.13,4543326,"metal");e(u*(l*.5-.34),r+s*i/2,c,.33,s*i,.38,4543326,"metal")}for(let u=0;u<s;u++){let h=r+u*i;if(n&&e(0,h+.08,c+.29,l,.185,.29,4543326,"metal"),!(a%2)){for(let f of St)if(e(f*7.52,h+.13,c+.85,6.96,.29,2.35,u%3?11845057:15328986,"concrete"),!!n){e(f*7.52,h+.85,c+1.94,6.86,1.02,.083,6456467,"metal"),e(f*7.52,h+1.42,c+1.96,6.92,.1,.11,2899018,"metal");for(let d of[-1,0,1])e(f*7.52+3.36*d,h+.85,c+1.98,.09,1.15,.11,4543326);e(f*10.91,h+.88,c+1,.08,1.2,1.92,11845057,"metal"),(u+a+(f===1?1:0))%3===0&&(e(f*9.26,h+.59,c+.82,1.74,.65,.82,8676172),t.ball(f*9.26,h+1.16,c+.88,1.85,1.11,.96,5864504))}}}});Ss(t,0,o,0,22.17,20.44),e(0,o+1.9,-1,18.1,3.8,14,5601425,"curtain"),Ss(t,0,o+3.8,-1,18.5,14.6),e(0,o+3.21,0,7.4,6.5,19.76,4543326,"metal"),Ss(t,0,o+6.46,0,7.6,19.93);for(let a of St)t.hvac(6*a,o+4,-4.67),t.hvac(1,o+6.65,4.4*a),e(a*7.6,o+.95,8.17,5.8,1.2,2.29,5864504,"leaf")}function Ax(t){Hi(t,6910314);let{box:e,near:n,ball:i}=t,s=14,r=3.69,o=4.5+s*r;e(0,4.5+s*r/2,0,16.9,s*r,16.9,3954009,"curtain");for(let a=0;a<4;a++)t.at(0,0,0,a*yt/2,()=>{for(let c of[-7.8,-3.6,3.6,7.8])e(c,4.5+s*r/2,8.51,.63,s*r,.61,4543326,"metal");for(let c=0;c<s;c++){let l=4.5+c*r,h=((a+c)%2?1:-1)*(c%3===0?3.2:5.4),f=c%3===0?14.19:10.9;if(e(h,l,9.81,f,.36,4.23,13422777,"concrete"),n&&e(h,l+.52,11.26,f-.12,.92,1.19,5464652,"stone"),!n){e(h,l+1.54,11,f-.27,1.67,1.67,c%2?5864504:4482617,"leaf");continue}e(h,l+1.35,10.63,f,.11,.14,4543326);for(let d=0;d<4;d++){let g=h+f*(d/4-.375),x=(d+c*3+a)%5===0,p=x?2.85:1.18+.63*Math.sin(d+a+c),m=[4678446,7836224,3496245,6652994][(c+d+a)%4];x&&e(g,l+1.86,11.43,.154,2.27,.15,8806465,"wood"),i(g,l+.91+.45*p,11.44,3.57,p,2.23,m),(d+c)%3===0&&i(g,l+.52,12.05,1.34,2.18,1.15,m)}}});Ss(t,0,o,0,17.62,17.62);for(let a of St)e(a*7.66,o+1,0,1.83,1.47,16.4,5864504,"leaf"),e(0,o+1,a*7.62,14.18,1.47,1.92,7377479,"leaf"),t.hvac(a*2.23,o+.21,-3.7,1.41),e(a*2.75,o+.72,1.9,5.25,.25,5,5071728,"solar",0,-.17)}function dr(t,e,n,i,s,r){let o=(a,c,l)=>{let[u,h]=i[a],f=i[Math.max(0,a-1)],d=i[Math.min(i.length-1,a+1)],g=Math.atan2(d[1]-f[1],d[0]-f[0]);return[e+c*n/2,u+Math.sin(g)*l,h-Math.cos(g)*l]};for(let a=1;a<i.length;a++){for(let c of[0,s]){let l=[o(a-1,-1,c),o(a-1,1,c),o(a,1,c),o(a,-1,c)];t.face(c?l.reverse():l,r,"metal")}for(let c of St){let l=[o(a-1,c,0),o(a-1,c,s),o(a,c,s),o(a,c,0)];t.face(c===1?l:l.reverse(),r,"metal")}}for(let a of[0,i.length-1]){let c=[o(a,-1,0),o(a,1,0),o(a,1,s),o(a,-1,s)];t.face(a?c:c.reverse(),r)}}function Rx(t){Hi(t,11897434);let{box:e,near:n}=t,i=15,s=3.44,r=a=>8.4+5.58*Math.sin(Math.PI*(a+.33)/(i+.55));for(let a=0;a<i;a++){let c=4.45+a*s,l=r(a);if(e(0,c+s/2,0,15.27,s,2*l-4,7493442,"wood"),e(0,c,0,15.96,.37,2*l,15125142,"stone"),!!n)for(let u of St)t.at(0,0,0,u>0?0:yt,()=>{if(e(0,c+1.73,l-1.94,14.9,3.13,.185,4744560,"curtain"),a===11||a===12){e(0,c+1,l-.65,14.63,1.31,.91,5864504,"leaf");for(let h=0;h<7;h++)t.ball(2*h-6,c+1.5,l-.52,2.65,1.23,1.28,h%2?8231252:5864504)}e(0,c+.82,l-.24,15.1,1.13,.089,8547154,"metal"),e(0,c+1.43,l-.24,15.3,.09,.16,15328986,"metal");for(let h=-6;h<=6;h+=3)e(h,c+1.75,l-.47,.21,3.5,.24,11897434,"wood")}),t.at(u*7.66,0,0,u*yt/2,()=>{e(0,c+1.79,0,l*2-4.1,2.88,.18,5796739,"curtain");for(let h of St)e(h*(l-2.15),c+1.79,.15,.23,3.38,.22,11897434,"metal")})}let o=[];for(let a=0;a<=i;a++)o.push([4.3+a*s,r(a)+.31]);for(let a=1;a<12;a++)o.push([4.3+i*s+4.4*Math.sin(a*yt/12),(r(i)+.31)*Math.cos(a*yt/12)]);for(let a=i;a>=0;a--)o.push([4.3+a*s,-r(a)-.31]);for(let a of St)if(dr(t,a*7.95,.87,o,.72,15328986),e(a*8.01,30.23,0,.81,52.4,3.58,3491924,"glass"),n)for(let c of St)e(a*8.53,30.2,c*1.88,.5,52.6,.39,11897434,"wood");if(dr(t,0,15.54,o.slice(i,i+13),.44,6257029),n)for(let a=-3;a<=3;a++)dr(t,2*a,.16,o.slice(i,i+13),.18,11845057)}function Cx(t){Hi(t,4543326);let{box:e,near:n}=t;for(let i of St)for(let s of St){let r=s<0?4:i<0?3:2;t.at(i*10.73,0,s*10.73,0,()=>{e(1.81*i,2.3,0,5.74,4.6,9.36,4543326,"curtain"),e(-2.87*i,2.3,1.28*s,3.62,4.6,6.8,4543326,"curtain");for(let a=0;a<r;a++){let c=4.46+a*10.98,l=a%2?10.5:11.68;if(e(0,c+5.46,0,l,10.94,l,6716553,"curtain"),e(0,c+.24,0,l+.57,.55,l+.57,15328986),n)for(let u=0;u<4;u++)t.at(0,c,0,u*yt/2,()=>{for(let h of[-2,-1,0,1,2])e(h*(l-.58)/4,5.55,l/2+.11,.39,10.8,.42,15328986,"stone");for(let h of[1,2,3])e(0,h*3.52,l/2+.12,l,.25,.34,11845057)})}let o=4.46+r*10.98;Ss(t,0,o,0,11.51,11.51),t.hvac(-1.25,o+.31,1.71),t.tree(2.62,o+.28,-2.61,4.68)})}for(let i=0;i<4;i++)t.at(0,0,0,i*yt/2,()=>{let s=[16,6.2,27.3,17.3][i];e(0,s+3.39,10.73,11.3,6.76,7.85,5601425,"curtain");for(let r of[0,6.8])e(0,s+r,10.73,11.6,.39,8.41,15328986);if(n)for(let r=-2;r<=2;r++)e(r*2.3,s+3.39,14.77,.25,6.79,.27,11845057);if(e(0,s+7.43,10.8,11.36,1.04,5.38,5864504,"leaf"),n)for(let r=-2;r<=2;r++)t.ball(r*2.12,s+7.91,10.72,3,2.49,3.3,7508811)})}function Ff(t,e,n,i,s){let{face:r,near:o}=t,a=(c,l)=>Array.from({length:n},(u,h)=>e(2*yt*h/n,c,l));for(let c=0;c<i;c++){let l=c/i,u=(c+1)/i,h=a(l,0),f=a(u,0);for(let p=0;p<n;p++){let m=(p+1)%n;r([h[p],h[m],f[m],f[p]],5602454,"curtain"),o&&p%2===0&&t.beam(...h[p],...f[p],.11,11845057,"metal")}let d=a(l,s?1.54:.23),g=a(l+.005,s?1.54:.23),x=a(l+.022,1.52);for(let p=0;p<n;p++){let m=(p+1)%n;r([d[p],d[m],g[m],g[p]],s?15328986:11845057,"metal"),o&&(r([d[m],d[p],h[p],h[m]],7962238),r([g[p],g[m],h[m],h[p]],6648444),s&&(r([g[p],g[m],x[m],x[p]],7837600,"metal"),p%2===0&&t.beam(...g[p],...x[p],.09,4543326,"metal")))}}r(a(1,0),7239809,"concrete"),r(a(0,0).reverse(),11845057)}function Ix(t){Hi(t,6912388);let{near:e,box:n}=t;Ff(t,(o,a,c)=>{let l=Math.sin(yt*a),u=Math.sin(o),h=Math.cos(o),f=d=>Math.sign(d)*Math.pow(Math.abs(d),.55);return[f(u)*(10+1.03*l+c),4.47+53.6*a,f(h)*(8.95+.64*l+c)]},e?24:12,16,!0);for(let o of St){let a=[];for(let c=0;c<=32;c++){let u=c/32*yt,h=.33+60.67*Math.pow(Math.sin(u),.34),f=Math.min(1,Math.abs((h-29)/32)),d=12.92+1.85*f*f;a.push([h,d*Math.sign(Math.cos(u))*Math.min(1,Math.pow(Math.abs(Math.cos(u)),.54)*1.74)])}a.splice(1,0,[4.44,14.13],[10,13.66],[18,13.18]),a.splice(-1,0,[18,-13.18],[10,-13.66],[4.44,-14.13]),dr(t,o*4.05,1.29,a,.98,15066589),n(0,31,o*11.69,7.23,54.1,.61,3560301,"curtain"),n(o*11.77,31,0,1.37,54,4.32,4543326,"metal");for(let c of St)n(o*12.61,31,c*2.08,.41,54,.36,11845057,"metal");if(n(o*7.37,58.71,0,3.54,1.34,11.48,5864504,"leaf"),e)for(let c=0;c<7;c++)t.ball(o*7.41,59.42,c*1.52-4.6,2.4,1.53,2.26,6587717)}let r=[];for(let o=0;o<=12;o++)r.push([57.89+2.55*Math.sin(yt*o/12),8.52*Math.cos(yt*o/12)]);if(dr(t,0,7.6,r,.24,4285312),e)for(let o=-2;o<=2;o++)dr(t,o*1.28,.13,r,.08,11845057)}function Px(t){Hi(t);let{near:e,face:n}=t,i=(r,o,a)=>{let c=9.16+3.06*Math.sin(yt*o),l=u=>Math.sign(u)*Math.pow(Math.abs(u),.53);return[l(Math.sin(r))*(c+a),4.46+o*50.25,l(Math.cos(r))*(c*.87+a)]};Ff(t,i,e?32:12,15,!1);for(let r=0;r<4;r++){let o=e?36:14,a=(c,l,u)=>{let h=c/o,f=r%2?1-h:h,d=r*yt/2+Math.PI*.5+(f-.5)*1.58+l*(.045+.135*Math.abs(2*h-1)**3),g=i(d,h,u+(1-h)**9*2.7);return g[1]-=(1-h)**10*4.21,g};for(let c=0;c<o;c++){for(let l of[.15,1.18]){let u=[a(c,-1,l),a(c,1,l),a(c+1,1,l),a(c+1,-1,l)];n(l===1.18?u:u.reverse(),15328986,"metal")}for(let l of St){let u=[a(c,l,1.18),a(c,l,.15),a(c+1,l,.15),a(c+1,l,1.18)];n(l>0?u:u.reverse(),11845057,"metal")}}}for(let r of St)t.hvac(r*2.62,54.74,-.35,1.67);let s=e?40:12;for(let r=0;r<s;r++){let o=r*2*yt/s,a=(r+1)*2*yt/s,c=i(o,1,1.21),l=i(a,1,1.21),u=i(a,1,-.28),h=i(o,1,-.28);n([c,l,u,h],15328986),n([c,[c[0],54.08,c[2]],[l[0],54.08,l[2]],l],15328986)}}function mc(t,e,n,i,s,r,o,a){function c(f,d,g){return[[e-f,n-d,i+g],[e+f,n-d,i+g],[e+f,n+d,i+g],[e-f,n+d,i+g]]}let l=c(s/2,r/2,.045);if(t.face(l,a,"glass"),!t.near)return;let u=c(s/2+.102,r/2+.12,.166),h=c(s/2+.102,r/2+.12,-.05);for(let f=0;f<4;f++){let d=(f+1)%4;t.face([u[f],u[d],l[d],l[f]],o,"metal"),t.face([h[f],h[d],u[d],u[f]],o)}s>1.5&&t.box(e,n-r/2-.078,i+.14,s+.34,.121,.34,o,"stone")}function Dx(t){let{box:e,near:n}=t,i=11758162;Hi(t,i),e(0,10.92,-.13,32.2,12.96,16.91,i,"brick");for(let s of St){e(s*13.12,8.75,1,6.86,17.41,18.76,i,"brick"),e(s*12.82,17.62,1,7.96,.52,19.12,12827564,"stone"),e(s*12.82,.54,11.93,6.1,.72,1.41,5864504,"leaf");for(let r of[0,1,2,3])t.at(0,0,0,yt/2*r,()=>{if(r===0||r===2)for(let o=0;o<5;o++){let a=o*3.35+2.16;for(let c=0;c<2;c++)mc(t,s*(10.61+3.68*c),a,10.41-(r===2?2:0),1.85,2.19,15328986,5601425),o>0&&mc(t,s*(4.42+c*3.01),a,r===2?8.65:8.34,1.85,2.19,15328986,5601425);if(!(!o||r===2)&&(e(s*14.27,a-1.42,11.2,5.25,.25,2.21,12827564),n)){t.rail(s*14.27,a-1.3,12.21,5.25,1.17);for(let c of St)t.at(s*14.27+c*2.58,a-1.31,11.22,c*yt/2,()=>t.rail(0,0,0,2.02))}}else for(let o=0;o<5;o++)for(let a of[2.91,6.53])mc(t,s*a,o*3.35+2.13,16.58,1.79,2.06,15328986,5601425)});t.hvac(s*11.9,17.92,-2,1.47)}for(let s of[0,2])t.at(0,0,0,s*yt/2,()=>{e(0,10.92,8.65,5.39,12.87,.42,5601425,"curtain");for(let r of St)e(r*2.78,10.92,8.76,.36,13,.44,12827564)});Ss(t,0,17.55,0,32.55,17.62,12827564)}function Lx(t){let{box:e,near:n}=t;Hi(t,6725291);let i=[[-11.9,4.3,8.5,15,7,14452072,1],[12.3,6.9,7.6,12.6,4,7708092,0],[-11.2,-9.6,9,10.7,6,12621945,0],[11.3,-8.6,9.1,14.4,8,14727009,0],[-3,-11.68,7.3,8.1,9,7442607,1],[4.2,-10.78,6.6,9.3,5,13200206,0],[-4.7,6.1,5.92,5.12,3,8627876,0],[5.3,6.6,6.1,4.4,4,8560298,1]];for(let[s,r,o,a,c,l,u]of i){if(Math.abs(s)>9){let d=o/2+Math.abs(s)-9.54;e(Math.sign(s)*(9.54+d/2),2.35,r,d,4.4,a,l,"plaster"),t.at(Math.sign(s)*(Math.abs(s)+o/2),0,r,Math.sign(s)*yt/2,()=>t.win(0,2.3,0,a-1.6,3.07,11897434,5601425,4));for(let g of St)t.at(Math.sign(s)*(9.54+d/2),0,r+a/2*g,g===1?0:yt,()=>t.win(0,2.3,0,d-1,3.33,4543326,5601425))}else if(r<0){let d=-r+a/2-8.51;e(s,2.35,-8.51-d/2,o,4.4,d,l,"plaster")}let f=c*3.31;e(s,(4.51+f)/2,r,o,f-4.51,a,l,"plaster");for(let d=0;d<4;d++)t.at(s,0,r,d*yt/2,()=>{let g=d%2?a:o,x=Math.floor(g/2.63);for(let p=1;p<c;p++)for(let m=0;m<x;m++){let S=(m+.5-x/2)*(g/x),w=(d%2?o:a)/2;i.some(([E,T,R,I,M])=>{let y=s+[S,w,-S,-w][d],P=r+[w,-S,-w,S][d];return E!==s&&Math.abs(y-E)<R/2+.28&&Math.abs(P-T)<I/2+.28&&M>p})||mc(t,S,2+p*3.31,w,1.31,1.83,6509898,4413282)}});if(u){if(t.roof(s,f,r,a+.18,4.26,o+.18,l,"metal",0,yt/2),n)for(let d of St)e(s+o*.25+.1,f+2.26,r+d*a*.159,Math.hypot(o/2,4.26)*.76,.17,a*.29,2506328,"solar",0,0,-Math.atan2(4.26,o/2))}else Ss(t,s,f,r,o+.14,a+.12,12827564),n&&t.hvac(s,f+.2,r)}}var Of={"normal:apartment_high":Tx,"dense:0:1":Ax,"dense:0:2":Rx,"dense:0:3":Cx,"modern:0:0":Ix,"modern:0:1":Px,"extra:brick_apartments":Dx,"extra:color_block_homes":Lx};var Bf=[];function Gi(t,e,n,i,s,r,o,a){let c=e[n];if(!c)throw new Error("Unregistered design "+n);let l=t==="\u516C\u5171",u=n==="shop:0:2"?"outdoor":l||["shop:0:0","shop:3:4"].includes(n)?"custom":"standard";Bf.push({id:n,type:i,label:s,group:t,size:r,draw:c,interior:u,portal:{u:o/20,v:a/20,lift:.014,width:l?.12:.125,height:l?.168:.145}})}var Ux={"mansion:0:3":"\u7EA2\u7816\u4E54\u6CBB\u5E84\u56ED","mansion:0:2":"\u5929\u53F0\u6CF3\u6C60\u522B\u5885","mansion:0:0":"\u7070\u74E6\u5ECA\u5E90","mansion:1:0":"\u7EA2\u7816\u95E8\u5ECA\u5B85","mansion:1:1":"\u53CC\u9732\u53F0\u6CF3\u6C60\u5B85","mansion:1:4":"\u7EA2\u7816\u5217\u67F1\u5E9C\u90B8","mansion:2:0":"\u53CC\u9601\u56DE\u5ECA\u5E9C\u90B8","mansion:2:1":"\u53CC\u6C60\u7A7A\u6E2F\u5B85","mansion:2:3":"\u767D\u5899\u767E\u53F6\u5B85","mansion:3:0":"\u8910\u74E6\u77F3\u95E8\u5E84\u56ED","mansion:3:1":"\u73BB\u7483\u4E2D\u5EAD\u522B\u5885","mansion:3:2":"\u7EA2\u7816\u5F27\u5EAD\u5E84\u56ED","mansion:3:3":"\u68D5\u6988\u8F66\u9662","mansion:4:0":"\u53CC\u70DF\u56F1\u82B1\u56ED\u5B85","mansion:4:1":"\u5730\u4E2D\u6D77\u62F1\u5ECA\u5E84\u56ED","mansion:4:3":"\u65E5\u5149\u6CF3\u6C60\u5B85","mansion:5:1":"\u5341\u5B57\u810A\u5217\u67F1\u5E84\u56ED","mansion:5:2":"\u5929\u7A97\u5217\u67F1\u5E9C\u90B8","mansion:5:4":"\u5C16\u9876\u82B1\u56ED\u53E4\u5821","mansion:0:4":"\u767D\u77F3\u67F1\u5ECA\u5E84\u56ED","mansion:1:2":"\u7EFF\u9876\u7A7A\u5EAD","mansion:1:3":"\u6258\u65AF\u5361\u7EB3\u6CF3\u9662","mansion:4:4":"\u53CC\u5854\u5706\u5821","mansion:4:2":"\u60AC\u6311\u82B1\u56ED\u5B85","normal:mansion":"\u73AF\u5EAD\u6CF3\u6C60\u5E84\u56ED","mansion:2:2":"\u77F3\u62F1\u55B7\u6CC9\u5EAD\u9662","mansion:2:4":"\u56DB\u89D2\u5C16\u5854\u53E4\u5821","mansion:3:4":"\u6CD5\u5F0F\u6298\u9876\u5E9C\u90B8","mansion:5:0":"\u9636\u6A90\u7EA2\u7816\u5B85","mansion:5:3":"\u53CC\u7FFC\u5C71\u5899\u5E84\u56ED"};for(let[t,e]of Object.entries(Ux))Gi("\u5E84\u56ED",If,t,"mansion",e,2,0,8.5);var Nx={"shop:0:3":"\u5C4B\u9876\u83DC\u56ED\u5E02\u96C6","shop:0:4":"\u7389\u7C73\u997C\u5C0F\u9986","shop:1:3":"\u77F3\u7A91\u9762\u5305\u574A","shop:1:2":"\u84DD\u5149\u6570\u7801\u5E97","shop:4:1":"\u73BB\u7483\u82B1\u623F","shop:4:3":"\u91D1\u9970\u5E97","shop:5:2":"\u9ED1\u80F6\u5531\u7247\u884C","shop:1:4":"\u96C6\u88C5\u7BB1\u9910\u5427","shop:1:1":"\u62F1\u989D\u82B1\u5E97","shop:4:2":"\u7EA2\u7816\u6C7D\u914D\u94FA","shop:4:4":"\u8305\u8349\u6D77\u6EE9\u5E97","shop:3:0":"\u53CC\u6A90\u8336\u697C","shop:0:0":"\u73BB\u7483\u6570\u7801\u5C55\u5385","shop:3:4":"\u6E05\u6C34\u6DF7\u51DD\u571F\u5C55\u9986","shop:0:2":"\u6D82\u9E26\u6ED1\u677F\u573A","shop:3:1":"\u84DD\u7A97\u767D\u5C4B","shop:3:2":"\u96EA\u5C4B\u6ED1\u96EA\u5E97","shop:4:0":"\u58C1\u753B\u670D\u9970\u94FA","shop:5:0":"\u9713\u8679\u8857\u89D2\u5427","normal:shop_small":"\u7CD6\u679C\u5C4B","normal:shop_medium":"\u7EA2\u7816\u767E\u8D27\u5E97"};for(let[t,e]of Object.entries(Nx)){let n=t==="normal:shop_medium"||/^shop:([45]:|3:[24])/.test(t);Gi("\u5546\u94FA",Df,t,n?"shop_medium":"shop_small",e,1,0,6)}var Fx={"dense:0:1":"\u5782\u76F4\u68EE\u6797\u516C\u5BD3","dense:0:2":"\u5F27\u9876\u6728\u5ECA\u516C\u5BD3","dense:0:3":"\u7A7A\u6865\u5EAD\u9662","modern:0:0":"\u94F6\u7FFC\u9732\u53F0\u5854","modern:0:1":"\u73AF\u5E26\u73BB\u7483\u5854","normal:apartment_high":"\u6D77\u6E2F\u9AD8\u5C42\u4F4F\u5B85","extra:brick_apartments":"\u7EA2\u7816\u516C\u5BD3","extra:color_block_homes":"\u5F69\u8272\u8857\u574A"};for(let[t,e]of Object.entries(Fx)){let n=t.startsWith("extra:")?t.slice(6):"apartment_high";Gi("\u4F4F\u5B85",Of,t,n,e,2,0,8.5)}Gi("\u4F4F\u5B85",so,"extra:solar_house","solar_house","\u5149\u4F0F\u5C0F\u5B85",1,0,5);Gi("\u4F4F\u5B85",so,"extra:slate_cottage","slate_cottage","\u9752\u74E6\u6728\u5C4B",1,0,5);Gi("\u4F4F\u5B85",so,"extra:terrace_villa","terrace_villa","\u9732\u53F0\u522B\u5885",2,0,8.5);Gi("\u4F4F\u5B85",so,"normal:house_medium","house_medium","\u53CC\u5C42\u82B1\u56ED\u5B85",1,0,5);var Ox=[["services:2:1","hospital","\u4F4F\u9662\u95E8\u8BCA\u90E8",2,0,8],["services:2:3","hospital","\u73AF\u5C9B\u533B\u7597\u4E2D\u5FC3",2,0,5],["services:2:4","hospital","\u8FDE\u5ECA\u533B\u9662",2,0,2],["services:3:1","school","\u6E38\u4E50\u573A\u5C0F\u5B66",2,-5,2],["services:3:3","school","\u7EFC\u5408\u6559\u5B66\u697C",2,0,1],["services:3:4","school","\u4E2D\u5EAD\u5B66\u56ED",2,0,-5],["services:0:1","police_station","\u767D\u77F3\u95E8\u5385\u8B66\u7F72",1,0,3],["services:0:3","police_station","\u8054\u52E4\u8B66\u52A1\u4E2D\u5FC3",1,0,3],["services:1:1","fire_station","\u53CC\u8F66\u5E93\u6D88\u9632\u7AD9",1,0,4],["services:1:3","fire_station","\u56F4\u5408\u6D88\u9632\u652F\u961F",1,0,0],["services:4:1","university","\u6797\u836B\u5927\u5B66",3,0,-6],["services:4:2","university","\u65B9\u5EAD\u5927\u5B66",3,0,-12],["services:4:3","university","\u4F53\u80B2\u5927\u5B66",3,-4,-4],["services:4:4","university","\u6D41\u7EBF\u79D1\u6280\u5927\u5B66",3,0,0],["services:5:0","power_plant","\u6237\u5916\u53D8\u7535\u7AD9",2,-9,15],["services:5:1","power_plant","\u7816\u780C\u706B\u7535\u5382",2,-3,14],["services:5:2","power_plant","\u53CC\u673A\u7EC4\u7535\u5382",2,14,13],["services:5:4","power_plant","\u7A79\u9876\u80FD\u6E90\u4E2D\u5FC3",2,0,16],["services:0:0","police_station","\u7EA2\u7816\u8B66\u7F72",1,0,5],["services:0:2","police_station","\u7A7A\u52E4\u8B66\u7F72",1,0,4],["services:1:0","fire_station","\u5355\u8F66\u5E93\u6D88\u9632\u7AD9",1,5.4,4],["services:1:2","fire_station","\u62F1\u9876\u6D88\u9632\u603B\u7AD9",1,0,3],["services:2:0","hospital","\u793E\u533A\u95E8\u8BCA",2,0,1],["services:2:2","hospital","\u5341\u5B57\u4F4F\u9662\u697C",2,0,5],["services:3:0","school","\u949F\u697C\u5C0F\u5B66",2,0,10],["services:4:0","university","\u67F1\u5ECA\u5927\u5B66",3,0,12],["normal:city_hall","city_hall","\u7A79\u9876\u5E02\u653F\u5385",2,0,10],["normal:museum","museum","\u5341\u5B57\u5929\u7A97\u535A\u7269\u9986",3,0,16],["services:0:4","police_station","\u7A7A\u9632\u6307\u6325\u5854",1,0,5],["services:1:4","fire_station","\u73BB\u7483\u5E55\u5899\u6D88\u9632\u5C40",1,0,6],["services:3:2","school","\u64CD\u573A\u4E2D\u5B66",2,-4,1],["services:5:3","power_plant","\u53CC\u5854\u7535\u7AD9",2,0,9]],Bx={...Nf,...Af};for(let t of Ox)Gi("\u516C\u5171",Bx,...t);var ws=Bf,pr=new Map(ws.map(t=>[t.id,t]));function zx(t,e={}){let n=wf(t.draw,e);return n.name=t.id,n}function gc(t={value:0}){let e={near:rc(t),far:rc(t,!0)},n=new Map;function i(o,a,c){let l=zx(o,a),u=new ss(new Float32Array(c),1);u.setUsage($a),l.setAttribute("electric",u);let h=new Br(l,e[a.lod??"near"],c);h.name="IsoCity "+o.id,h.instanceMatrix.setUsage($a),h.castShadow=a.lod!=="far",h.receiveShadow=!0,h.count=0;let f=new ot;function d(g){if(g.length>c)throw new RangeError("Exceeded asset batch capacity "+c);h.count=g.length,h.visible=g.length>0;for(let x=0;x<g.length;x++){let p=g[x];h.setMatrixAt(x,f.makeRotationY(p.yaw).setPosition(p.x,p.base,p.z)),u.setX(x,Number(p.powered))}return h.instanceMatrix.needsUpdate=u.needsUpdate=!0,h.boundingBox=h.boundingSphere=null,h.visible&&h.computeBoundingSphere(),h}return{mesh:h,place:d,capacity:c}}function s(o,a={},c=14){let l=[o.id,a.lod??"near",!!a.open,!!a.mirrored].join("/"),u=n.get(l);if(u){if(c>u.capacity)throw new RangeError("Allocate the maximum capacity on first use");return u}if(!Number.isSafeInteger(c)||c<=0)throw new RangeError("Invalid capacity");let h=i(o,a,c);return n.set(l,h),h}function r(){for(let{mesh:o}of n.values())o.removeFromParent(),o.dispose(),o.geometry.dispose();n.clear(),e.near.dispose(),e.far.dispose()}return{night:t,batch:s,dispose:r}}var Ct=t=>document.getElementById(t),uo=document.querySelector("canvas"),vc=document.querySelector("input"),Hf=window.ISOCITY_REFERENCES,zf=uo.parentElement,Si=location.search.includes("proof");document.body.classList.toggle("proof",Si);var Wi=(t,e)=>Ct(t).setAttribute("aria-pressed",String(e)),Mc=new di;function Vx(){try{return new nc({canvas:uo,antialias:!0,alpha:!0,preserveDrawingBuffer:Si})}catch(t){throw Ct("fail").hidden=!1,t}}var ni=Vx();ni.setPixelRatio(Si?1:Math.min(devicePixelRatio,innerWidth<760?1.65:2));ni.shadowMap.enabled=!0;ni.shadowMap.type=ra;var Mi=new er;Mi.castShadow=!0;var Vf=innerWidth<760&&!Si?1024:2048;Mi.shadow.mapSize.set(Vf,Vf);var xc=new Yr(16775935,14602683),bc=new er(16773326),mo=new Ut(new os(90,90),new Wr({opacity:.16}));mo.rotation.x=-Math.PI/2;mo.position.y=-.065;mo.receiveShadow=!0;var yc=new li;function go(t,e,n,i,s,r,o){let a=new Ut(new zn(i,s,r),new wn({color:o}));a.position.set(t,e,n),a.receiveShadow=!0,yc.add(a)}go(0,-.001,.875,1.98,.01,.25,8886111);go(0,.004,.876,.214,.009,.246,13945272);go(.43,.004,.875,.283,.01,.249,10394772);for(let t=0;t<3;t++)go(0,.008,.804+t*.077,.213,.002,.003,9736066);for(let t of[-1,1])go(.43+t*.125,.009,.875,.007,.002,.216,15131091);Mc.add(yc);var fo=new Ut(new zn,new wn({color:12104613}));fo.receiveShadow=fo.castShadow=!0;Mc.add(Mi,xc,bc,mo,fo);var wt,Rt,tt=pr.get(location.hash.slice(1))??ws[0],_c=gc(),ti,Es=1,xn=!1,po=!0,gr=!1,Xi=!1,As=!1,Ts=!1,Sc="iso",mr="\u5168\u90E8",xr=0;function _r(){ni.render(Mc,wt)}function ph(){xr=0,Ts&&(Rt.autoRotate=!0,Rt.update(),xr=requestAnimationFrame(ph)),_r()}function Hx(){!xr&&!Ts&&(xr=requestAnimationFrame(ph))}function Gf(){document.body.classList.toggle("dark",xn),_c.night.value=+xn,xc.color.set(xn?9811455:15922943),xc.groundColor.set(xn?9731461:15325373),xc.intensity=xn?.72:1.75,Mi.color.set(xn?11259647:16773593),Mi.intensity=xn?.68:2.08,bc.color.set(xn?7572953:14939391),bc.intensity=xn?.53:.68,mo.material.opacity=xn?.31:.18,Wi("night",xn),Wi("power",po)}function mh(t){Sc=t,Rt?.dispose();let e=zf.clientWidth,n=zf.clientHeight;ni.setSize(e,n,!1);let i=e/n,s=Es/tt.size;if(t==="street"){let r=tt.size*(s>1?1.18:1.34);wt=new Kt(43,i,.005,80),wt.position.set(r*.21,Math.min(.185,Es*.27),r);let o=new U((Xi?-1:1)*tt.portal.u,Math.min(.365,Es*.48),tt.size*.2);wt.lookAt(o),Rt=new no(wt,uo),Rt.target.copy(o)}else{let r=t==="back"?Math.PI+.69:.73,o=(s>1?.39:.54)+(t==="back"?-.16:0),a=tt.size*1.41*Math.sin(o)+Es*Math.cos(o),c=Math.max(tt.size*1.415/i,a)*(Si?1.09:1.32);wt=new Jn(-c*i/2,c*i/2,c/2,-c/2,.01,100);let l=new U(0,Es*.435,0);wt.position.set(Math.sin(r)*Math.cos(o),Math.sin(o),Math.cos(r)*Math.cos(o)),wt.position.multiplyScalar(9).add(l),wt.lookAt(l),Rt=new no(wt,uo),Rt.target.copy(l)}if(wt instanceof Jn){Rt.update(),wt.updateMatrixWorld();let r=new U,o=ti.geometry.getAttribute("position"),a=1,c=-1,l=0,u=()=>{r.project(wt),a=Math.min(a,r.y),c=Math.max(c,r.y),l=Math.max(l,Math.abs(r.x))};for(let f=0;f<o.count;f++)r.fromBufferAttribute(o,f),u();for(let f of[-.5,.5])for(let d of[-.5,.5])r.set(tt.size*f,-.065,tt.size*d),u();let h=new U(0,(a+c)*(wt.top-wt.bottom)/4,0).applyQuaternion(wt.quaternion);wt.position.add(h),Rt.target.add(h),wt.zoom=Math.min((Si?.904:.72)*2/(c-a),(Si?.928:.874)/l),wt.updateProjectionMatrix()}Rt.minPolarAngle=.045,Rt.maxPolarAngle=Math.PI*.499,Rt.minZoom=.42,Rt.maxZoom=7,Rt.minDistance=.11,Rt.maxDistance=20,Rt.zoomSpeed=1.18,Rt.autoRotateSpeed=1.66,Rt.addEventListener("change",Hx),Rt.update();for(let r of["iso","back","street"])Wi(r,r===t)}function qi(t,e=!0){tt=t,ti?.geometry.name!==t.id?(_c.dispose(),_c=gc()):ti.removeFromParent(),ti=_c.batch(tt,{lod:gr?"far":"near",open:As,mirrored:Xi},1).place([{x:0,z:0,yaw:0,base:0,powered:po}]),Mc.add(ti),Es=ti.geometry.boundingBox.max.y;let i=Math.max(tt.size,Es);Mi.position.set(-i*1.5,i*2.85,i*1.98),bc.position.set(i*2,i*1.55,-i*2),Mi.shadow.normalBias=i*.00127,Mi.shadow.bias=-2e-4;let s=Mi.shadow.camera;s.left=s.bottom=-i*.98,s.right=s.top=i*.98,s.near=.04,s.far=6*i,s.updateProjectionMatrix(),yc.visible=tt.type==="mansion"||tt.type==="terrace_villa",yc.scale.x=Xi?-1:1,fo.scale.set(tt.size,.064,tt.size),fo.position.y=-.0325,Ct("reference").src=Hf[tt.id],Ct("category").textContent="ISOCITY  /  "+tt.group,Ct("count").textContent=String(ws.indexOf(tt)+1).padStart(2,"0")+" / "+ws.length,document.querySelector("h1").textContent=tt.label,Ct("key").textContent=tt.id+"\u3000"+tt.type,Ct("size").textContent=tt.size+"\xD7"+tt.size,Ct("triangles").textContent=(ti.geometry.index.count/3).toLocaleString("en-US"),Ct("calls").textContent=String(ti.visible&&ti.count>0?1:0),Ct("tip").textContent=As?"\u5DF2\u663E\u793A\u9884\u7559\u95E8\u6D1E\uFF0C\u5BA4\u5185\u4E0E\u52A8\u6001\u95E8\u7531\u6E38\u620F\u6309\u9700\u52A0\u8F7D":"\u62D6\u52A8\u65CB\u8F6C\u3000\u6EDA\u8F6E\u7F29\u653E\u3000\u53F3\u952E\u5E73\u79FB\u3000\u2190 \u2192 \u5207\u6362\u5EFA\u7B51",document.querySelectorAll(".row").forEach(r=>r.setAttribute("aria-current",String(r.dataset.id===tt.id))),Wi("mirror",Xi),Wi("open",As),Wi("far",gr),Wi("spin",Ts),e&&mh(Sc),Gf(),_r()}function gh(t){wt instanceof Jn?(wt.zoom=gi.clamp(wt.zoom*t,.42,7),wt.updateProjectionMatrix()):(wt.position.sub(Rt.target).divideScalar(t).add(Rt.target),Rt.update()),_r()}function xh(){let t=vc.value.toLowerCase().trim();return ws.filter(e=>(mr==="\u5168\u90E8"||e.group===mr)&&(e.id+e.label+e.type).includes(t))}function _h(t){tt!==t&&(qi(t),Si||(location.hash=t.id))}function bh(){let t=xh(),e=Ct("list");e.replaceChildren(),t.length||(e.textContent="\u6CA1\u6709\u5339\u914D\u7684\u5EFA\u7B51");for(let n of t){let i=document.createElement("button");i.className="row",i.dataset.id=n.id,i.setAttribute("aria-current",String(tt===n));let s=new Image;s.src=Hf[n.id],s.alt="",s.loading="lazy";let r=document.createElement("span");r.textContent=n.label,i.append(s,r),i.onclick=()=>_h(n),e.appendChild(i)}}for(let t of["\u5168\u90E8","\u5E84\u56ED","\u5546\u94FA","\u4F4F\u5B85","\u516C\u5171"]){let e=document.createElement("button");e.textContent=t,e.setAttribute("aria-pressed",String(t===mr)),e.onclick=()=>{mr=t,vc.value="";for(let n of document.querySelectorAll(".filters button"))n.setAttribute("aria-pressed",String(n===e));bh(),Ct("list").scrollTop=0,mr!=="\u5168\u90E8"&&tt.group!==mr&&_h(xh()[0])},document.querySelector(".filters").appendChild(e)}vc.oninput=bh;Ct("export").onclick=async()=>{let t=Ct("export");t.disabled=!0;try{await bf(ti.geometry,tt,Xi,As,gr)}catch(e){console.error(e),t.textContent="\u5BFC\u51FA\u5931\u8D25"}finally{t.disabled=!1}};Ct("mirror").onclick=()=>{Xi=!Xi,qi(tt,!1)};Ct("open").onclick=()=>{As=!As,qi(tt,!1)};Ct("far").onclick=()=>{gr=!gr,qi(tt,!1)};Ct("night").onclick=()=>{xn=!xn,Gf(),_r()};Ct("power").onclick=()=>{po=!po,qi(tt,!1)};Ct("plus").onclick=()=>gh(1.3);Ct("minus").onclick=()=>gh(1/1.3);Ct("spin").onclick=()=>{Ts=!Ts,Wi("spin",Ts),Rt.autoRotate=Ts,xr||(xr=requestAnimationFrame(ph))};for(let t of["iso","street","back"])Ct(t).onclick=()=>{mh(t),_r()};window.addEventListener("keydown",t=>{if(t.target===vc||!["ArrowLeft","ArrowRight"].includes(t.key))return;let e=xh();e.length&&(_h(e[(e.indexOf(tt)+(t.key==="ArrowLeft"?-1:1)+e.length)%e.length]),document.querySelector(".row[aria-current=true]")?.scrollIntoView({block:"nearest"}))});window.addEventListener("hashchange",()=>{let t=pr.get(location.hash.slice(1));t&&tt!==t&&qi(t)});window.addEventListener("resize",()=>{mh(Sc),_r()});bh();qi(tt);Si&&Object.assign(window,{measure:(t,e,n)=>{let i=pr.get(t),s=new di,r=gc(),o=r.batch(i,{lod:n?"far":"near"},e),a=Math.ceil(Math.sqrt(e)),c=a*i.size,l=o.place(Array.from({length:e},(f,d)=>({x:(d%a-(a-1)/2)*i.size,z:(Math.floor(d/a)-(a-1)/2)*i.size,yaw:d%4*Math.PI/2,base:0,powered:d%3!==0})));s.add(l);let u=new Jn(-c,c,c,-c,.01,200);u.position.set(0,25,26),u.lookAt(0,1,0),ni.render(s,u);let h={id:t,lod:n?"far":"near",instances:l.count,calls:ni.info.render.calls,triangles:ni.info.render.triangles,instanceBytes:l.instanceMatrix.array.byteLength+l.geometry.getAttribute("electric").array.byteLength};return r.dispose(),h},capture:(t,e,n,i,s,r,o,a)=>(Sc=e,xn=n,gr=i,Xi=s,As=r,po=a,qi(pr.get(t)),gh(o),{image:uo.toDataURL(),calls:ni.info.render.calls,triangles:ni.info.render.triangles})});})();
