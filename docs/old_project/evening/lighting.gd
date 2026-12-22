extends Node2D
## Вечер для «Лета во дворе» 0.5. Родитель — Summer. Интерфейс рисуется позже, в CanvasLayer.
@export_range(0.0,1.0,0.01) var intensity := 1.0
@export_range(0.0,1.5,0.01) var sunlight := 1.0
@export_range(0.0,1.5,0.01) var shadows := 1.0
@export_range(0.0,2.0,0.01) var grain := 0.85
@export var warm_interiors := true

const FILM := preload("res://evening/evening.gdshader")
const LEAVES := [preload("res://evening/ash0.png"), preload("res://evening/ash1.png")]
const WIND := preload("res://evening/wind.png")
const WINDOWS := preload("res://evening/windows.png")
var _session
var _rect := ColorRect.new()
var _filter := ShaderMaterial.new()
var _last_map := 0
var _outside := false
var _last_settings := Vector4(-1, -1, -1, -1)
var _empty: ImageTexture

func _ready():
	_session = get_parent()
	if not ("location" in _session and "state" in _session and "props" in _session):
		push_warning("Добавьте Evening дочерним узлом Summer или запустите Preview.tscn.")
		set_process(false)
		return
	top_level = true
	z_index = 100
	process_priority = 100
	_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rect.material = _filter
	_rect.visible = false
	add_child(_rect)
	_filter.shader = FILM
	_filter.set_shader_parameter("wind_tex", WIND)
	_filter.set_shader_parameter("windows_tex", WINDOWS)
	var blank := Image.create(1, 1, false, Image.FORMAT_RGBA8)
	blank.fill(Color.TRANSPARENT)
	_empty = ImageTexture.create_from_image(blank)

## Повторно вызвать при перемещении деревьев скриптом в загруженной сцене.
func refresh_trees():
	if not _outside:
		_filter.set_shader_parameter("shade_tex", _empty)
		return
	var size: Vector2 = _session.location.get_node("Ground").texture.get_size()
	var map := Image.create(ceili(size.x/2), ceili(size.y/2), false, Image.FORMAT_RGBA8)
	map.fill(Color.TRANSPARENT)
	var stamps := []
	for asset in LEAVES:
		var stamp: Image = asset.get_image()
		stamp.convert(Image.FORMAT_RGBA8)
		stamps.append(stamp)
	for obj in _session.props:
		if obj.kind != "tree" or obj.cleared or not obj.visible:
			continue
		var pos := Vector2i((obj.global_position * 0.5).round()) - Vector2i(2,8)
		var stamp: Image = stamps[absi(hash(obj.name)) % stamps.size()]
		map.blend_rect(stamp, Rect2i(Vector2i.ZERO, stamp.get_size()), pos)
	_filter.set_shader_parameter("shade_tex", ImageTexture.create_from_image(map))

func _process(_delta):
	if not is_instance_valid(_session.location):
		_rect.visible = false
		return
	var current: int = _session.location.get_instance_id()
	if _last_map != current:
		_last_map = current
		_outside = _session.state.map == "yard"
		_filter.set_shader_parameter("outdoors", _outside)
		refresh_trees()
	_rect.visible = intensity > 0 and (_outside or warm_interiors)
	if not _rect.visible:
		return
	var view := get_viewport()
	var top_left := view.get_canvas_transform().affine_inverse() * Vector2.ZERO
	global_position = top_left
	_rect.size = view.get_visible_rect().size
	_filter.set_shader_parameter("origin_px", top_left)
	_filter.set_shader_parameter("seconds", _session.time)
	var settings := Vector4(intensity, sunlight, shadows, grain)
	if settings != _last_settings:
		_last_settings = settings
		_filter.set_shader_parameter("amount", intensity)
		_filter.set_shader_parameter("light_strength", sunlight)
		_filter.set_shader_parameter("shade_strength", shadows)
		_filter.set_shader_parameter("grain_strength", grain)
