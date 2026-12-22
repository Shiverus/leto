shader_type canvas_item;
render_mode unshaded;

// sRGB, как в исходном проекте (Compatibility). Разрешение экрана 512 × 288.
uniform sampler2D scene_tex : hint_screen_texture, repeat_disable, filter_nearest;
uniform sampler2D wind_tex : repeat_enable, filter_linear;
uniform sampler2D shade_tex : repeat_disable, filter_linear;
uniform sampler2D windows_tex : repeat_disable, filter_nearest;
uniform vec2 origin_px = vec2(0.0);
uniform float seconds = 0.0;
uniform float amount = 1.0;
uniform float light_strength = 1.0;
uniform float shade_strength = 1.0;
uniform float grain_strength = 0.85;
uniform bool outdoors = false;

float luminance(vec3 c) {
	return dot(c,vec3(0.26,0.63,0.11));
}

void fragment() {
	vec2 uv = SCREEN_UV;
	vec2 px = uv / SCREEN_PIXEL_SIZE;
	vec3 src = texture(scene_tex, uv).rgb;
	vec3 c = src;
	float y = luminance(c);
	float t = seconds;
	vec2 p = origin_px + px;
	float sun = 0.0;
	float shadow = 0.0;
	float bounce = 0.0;
	vec3 glass = vec3(0.0);
	if (outdoors) {
		// Узор остаётся в координатах двора. Движутся только мелкие просветы.
		vec2 motion = vec2(sin(t*.83+p.y*.031),cos(t*.52+p.x*.018));
		vec2 wind = texture(wind_tex, (p + motion*1.7)/256.0).rg;
		vec2 axis = vec2(p.x*.55,p.y-.475*p.x);
		vec2 streak = texture(wind_tex, axis/vec2(1310.0,642.0)).rg;
		float soft = texture(wind_tex, (p+vec2(197.0,57.0))/vec2(860.0,649.0)).r;
		float fleck = (wind.g-.5)*.68+(wind.r-.5)*.36;
		vec2 mask_size = vec2(textureSize(shade_tex,0))*2.0;
		float tree = texture(shade_tex,(p+motion*1.2+vec2(fleck*5.0))/mask_size).a;
		tree = clamp(tree*(1.06-fleck*.96),0.0,1.0);
		float edge = min(min(p.x-81.0,1711.0-p.x),1717.0-p.y);
		float porch = 1.0-smoothstep(213.0,276.0,p.y);
		float edge_shade = (1.0-smoothstep(5.0,144.0,edge))*(1.0-porch);
		float field = streak.r*.50+streak.g*.17+soft*.33+fleck*.23;
		// Узкие просветы между домами. Свет идёт слева направо вдоль теней.
		float slit = axis.y + 6.0*wind.r + 14.0*soft;
		float shaft = pow(max(0.0,cos((slit-32.0)*.036)),14.0);
		float pool = smoothstep(.40,.626,field+shaft*.085);
		float beam = smoothstep(.50,.74,field+fleck*.33);
		float exposure = mix(pool, .65+.27*pool,porch);
		sun = (exposure+.20*beam+.13*shaft)*(1.0-tree*.96)*(1.0-edge_shade*.7);
		shadow = max(tree*.92, .72*(1.0-exposure)+.43*edge_shade);
		bounce = .046*shaft*(1.0-tree)+(.050+.064*beam)*(1.0-uv.x)*(.97-.6*uv.y);
		if (p.y<260.0) {
			glass = texture(windows_tex,p/vec2(1792.0,260.0)).rgb;
			// Сдерживаем засветку на листве, закрывающей окна.
			float canopy = smoothstep(-.1,.015,src.g-src.r)*smoothstep(.005,.13,src.g-src.b);
			glass *= (1.0-canopy)*smoothstep(.13,.37,y);
		}
	}
	float warm = outdoors ? 1.0 : 0.48;
	float light = sun*light_strength;
	float dim = clamp(shadow*shade_strength,0.0,1.0);
	// Приподнятый чёрный и тёплая эмульсия, холодные тени в траве.
	c = mix(vec3(y),c,1.0-.113*warm);
	c *= vec3(1.005,.943,.877);
	c += vec3(.042,.012,.026)*(.76-y*.38);
	if (outdoors) {
		// Красные детали одежды и лица читаются даже в тени.
		float red = smoothstep(.11,.34,src.r-src.g);
		dim *= 1.0-.53*red;
		c = mix(c,c*vec3(.422,.52,.665)+vec3(.016,.021,.055),dim);
		c += (vec3(.218,.100,.018)*c+vec3(.077,.024,-.012)*smoothstep(.09,.52,y))*light;
		c += vec3(.93,.52,.26)*bounce*light_strength;
		float glint = .66+.34*sin(t*.91+floor(p.x/26.0)*2.1);
		c = mix(c,vec3(1.0,.715,.318),clamp(.75*glass.r*light_strength,0.0,.9));
		c += (glass.g*vec3(.23,.107,.029)+glass.b*glint*vec3(.79,.60,.36))*light_strength;
	} else {
		c = mix(src,c,.74);
	}
	// Мягкий ореол только у светлых участков, резкие границы спрайтов.
	vec2 d = SCREEN_PIXEL_SIZE*vec2(3.0,2.0);
	vec3 halo = texture(scene_tex,uv+d).rgb + texture(scene_tex,uv-d).rgb
		+ texture(scene_tex,uv+vec2(-d.x,d.y)).rgb + texture(scene_tex,uv+vec2(d.x,-d.y)).rgb;
	c += vec3(.077,.047,.020)*smoothstep(.58,.90,luminance(halo*.25))*(.26+light)*light_strength;
	c = min(c,vec3(.86)) + (1.0-exp(-max(vec3(0.0),c-.86)*6.8))*.16;
	vec2 corner = uv*2.0-1.0;
	c *= 1.0-.097*warm*pow(dot(corner,corner)*.5,1.7);
	vec2 roll = floor(t*10.0)*vec2(43.0,73.0);
	float grain = texture(wind_tex, (px+mod(roll,vec2(256.0)))/256.0).b-.5;
	c += vec3(grain*(.024+.026*y)*grain_strength*warm);
	COLOR = vec4(mix(src,clamp(c,0.0,1.0),amount),1.0);
}
