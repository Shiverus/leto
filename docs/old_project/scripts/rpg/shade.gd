@tool
extends CharacterBody2D
@export var profile: Resource
var hp := 0
var hurt_time := 0.0
var clock := 0.0
var push := Vector2.ZERO

func _ready():
	if profile:
		hp = profile.health

func tick(dt, point):
	clock += dt
	hurt_time -= dt
	var dist = position.distance_to(point)
	velocity = push
	push = push.move_toward(Vector2.ZERO,630*dt)
	if dist<profile.notice_distance and dist>12 and hurt_time<=0:
		velocity += position.direction_to(point)*profile.speed
	move_and_slide()
	queue_redraw()

func _draw():
	if not profile:
		return
	var t = clock*3.1 + position.x*0.02
	var p = Vector2(0,-14+roundi(sin(t)*2))
	draw_rect(Rect2(-11,-2,22,4),Color("261a4a77"))
	for j in 5:
		draw_rect(Rect2(p+Vector2(-10+j*4,2),Vector2(4,8+roundi(sin(t*2+j)*3))),Color("322654"))
	for j in 11:
		var w = roundi(sqrt(1-pow((j-5)*0.18,2))*12)
		draw_rect(Rect2(p+Vector2(-w,j*2-12),Vector2(w*2,2)),Color("211a43"))
		if j in [1,2,3,4,5,6,7,8,9]:
			draw_rect(Rect2(p+Vector2(-w+2,j*2-12),Vector2(w*2-4,2)),Color.WHITE if hurt_time>0 else profile.tint.darkened(j*0.066))
	for i in [-1,1]:
		draw_rect(Rect2(p+Vector2(i*5-2,-3),Vector2(4,5)),Color("ffcd79"))
		draw_rect(Rect2(p+Vector2(i*5-1,-3),Vector2(2,3)),Color("fff9ce"))
		draw_rect(Rect2(p+Vector2(i*8-1,-14),Vector2(3,5)),profile.tint)
	if hp<profile.health:
		draw_rect(Rect2(p+Vector2(-12,-21),Vector2(24,4)),Color("211a43"))
		draw_rect(Rect2(p+Vector2(-11,-20),Vector2(ceilf(22.0*hp/profile.health),2)),Color("ff986b"))
