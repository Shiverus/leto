extends Node2D
## В редакторе F6 открывает самостоятельную пробную сессию этой карты.
@export var map_id := "yard"
@export var title := "Во дворе"

func _ready():
	if get_parent() == get_tree().root:
		call_deferred("_preview")

func _preview():
	var session = load("res://scenes/main.tscn").instantiate()
	session.preview = map_id
	var tree = get_tree()
	tree.root.remove_child(self)
	tree.root.add_child(session)
	tree.current_scene = session
	queue_free()
