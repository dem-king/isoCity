// 20 model units = 1 tile. All pieces are centred, except roof, hvac, tree and rail which use base Y.
export type Skin = 'plain'|'glass'|'lit'|'brick'|'stone'|'plaster'|'tile'|'metal'|'wood'|'grass'|'leaf'|'pool'|'pave'|'slate'|'concrete'|'solar'|'blind'|'curtain';
export interface Kit {
  near: boolean;
  open: boolean;
  mirrored: boolean;
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,skin?:Skin,yaw?:number,pitch?:number,roll?:number):void;
  drum(x:number,y:number,z:number,diameter:number,h:number,c:number,skin?:Skin,topDiameter?:number,segments?:number):void;
  ball(x:number,y:number,z:number,w:number,h:number,d:number,c:number,skin?:Skin):void;
  beam(x:number,y:number,z:number,x2:number,y2:number,z2:number,thickness:number,c:number,skin?:Skin):void;
  // hip roof. inset=0 means gable, default min(w,d)/2. ridge along x. yaw rotates entire roof.
  roof(x:number,base:number,z:number,w:number,rise:number,d:number,c:number,skin?:Skin,inset?:number,yaw?:number):void;
  // nested local coordinates, rotate +Z towards +X by yaw
  at(x:number,y:number,z:number,yaw:number,draw:()=>void):void;
  // window centre on facade, projects along +z, defaults dark metal trim and blue glass
  win(x:number,y:number,z:number,w:number,h:number,frame?:number,glass?:number,panes?:number):void;
  // rail spans w along X; tree height incl trunk; hvac unit is 2.4 x 1.22 x 1.85
  rail(x:number,base:number,z:number,w:number,h?:number,c?:number):void;
  tree(x:number,base:number,z:number,h:number,c?:number):void;
  hvac(x:number,base:number,z:number,scale?:number):void;
}

export type Point = [number, number, number];
export interface Sculpt extends Kit {
  face(points: Point[], c: number, skin?: Skin): void;
}
