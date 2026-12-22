extends Node
## Тот же режим без сохранений, что у отдельной сцены двора по F6.
func _ready():
	var game = preload("res://evening/Summer.tscn").instantiate()
	game.preview = "yard"
	add_child(game)

# T / Е на русской раскладке. Только для сравнения во время предпросмотра.
func _unhandled_key_input(event: InputEvent):
	if event is InputEventKey and event.pressed and not event.echo:
		if event.physical_keycode == KEY_T and not (event.alt_pressed or event.ctrl_pressed or event.meta_pressed):
			$Summer/Evening.visible = not $Summer/Evening.visible
			get_viewport().set_input_as_handled()
