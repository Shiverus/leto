extends Node2D
const FONT = preload("res://scripts/ui/letters.gd")
const ART = preload("res://scripts/art.gd").SPRITES
const INK = Color("141023")
const BLUE = Color("28435b")
const NAVY = Color("172339")
const WHITE = Color("fff1cb")
const GOLD = Color("ffd063")
const MINT = Color("89e7bd")
const MUTED = Color("c2cbd3")
const STEEL = Color("51667a")
const SPACE = Color("203349")

func box(x,y,w,h,c):
	draw_rect(Rect2(round(x),round(y),w,h),c)

func length_px(text, scale_by := 1) -> int:
	var n = 0
	for ch in str(text):
		n += 5 if ch in " .,:!" else 8
	return n*scale_by

func txt(text,x,y,c := WHITE,n := 1,alignment := 0):
	var u = roundi(x-length_px(text,n)*alignment/2.0)
	for ch in str(text).to_upper():
		var i = FONT.ORDER.find(ch)
		if i>=0:
			draw_texture_rect_region(FONT.SHEET,Rect2(u,y,8*n,8*n),Rect2(i%16*8,(i>>4)*8,8,8),c)
		u += (5 if ch in " .,:!" else 8)*n

func paragraph(text,x,y,w,c := WHITE,spacing := 12):
	var line = ""
	for word in text.split(" "):
		var s = word if line=="" else line+" "+word
		if line!="" and length_px(s)>w:
			txt(line,x,y,c)
			y += spacing
			line = word
		else:
			line = s
	txt(line,x,y,c)
	return y+spacing

func panel(x,y,w,h,fill := NAVY,border := Color("fde5a9")):
	box(x+3,y+2,w-6,h,Color("131224aa"))
	for j in 3:
		var c = [INK,border,fill][j]
		box(x+j+2,y+j,w-j*2-4,h-j*2,c)
		box(x+j,y+j+2,w-j*2,h-j*2-4,c)
		box(x+j+1,y+j+1,w-j*2-2,h-j*2-2,c)
	box(x+4,y+3,w-8,1,Color("ffffff25"))

func icon(id,x,y,n := 1,alpha := 1.0):
	var art = ART[id] if id is String else id
	if not art:
		return
	var size = art.get_size()*n
	draw_texture_rect(art,Rect2((Vector2(x,y)-size*0.5).round(),size),false,Color(1,1,1,alpha))

func tag(text,x,y):
	var w = maxi(13,length_px(text)+6)
	box(x,y+2,w,11,Color("826452"))
	box(x,y,w,11,WHITE)
	txt(text,x+w*0.5,y+2,INK,1,1)

func diamond(p,c):
	for i in range(-3,4):
		box(p.x-3+absi(i),p.y+i,7-2*absi(i),1,c)

func meter(x,y,w,value,limit,c):
	box(x,y,w,6,INK)
	box(x+1,y+1,roundi((w-2)*value/float(limit)),4,c)

func plate(text,y):
	var w = length_px(text)+18
	panel(256-w/2.0,y,w,19)
	txt(text,256,y+6,WHITE,1,1)
