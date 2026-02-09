"""
Generate app icon and splash assets for the AutoCrop app.
Creates a clean, modern crop-tool icon with a purple gradient theme.
"""
from PIL import Image, ImageDraw, ImageFont
import os

ASSETS_DIR = os.path.join(os.path.dirname(__file__), '..', 'assets')


def draw_rounded_rect(draw, xy, radius, fill):
    """Draw a rounded rectangle."""
    x0, y0, x1, y1 = xy
    draw.rectangle([x0 + radius, y0, x1 - radius, y1], fill=fill)
    draw.rectangle([x0, y0 + radius, x1, y1 - radius], fill=fill)
    draw.pieslice([x0, y0, x0 + 2 * radius, y0 + 2 * radius], 180, 270, fill=fill)
    draw.pieslice([x1 - 2 * radius, y0, x1, y0 + 2 * radius], 270, 360, fill=fill)
    draw.pieslice([x0, y1 - 2 * radius, x0 + 2 * radius, y1], 90, 180, fill=fill)
    draw.pieslice([x1 - 2 * radius, y1 - 2 * radius, x1, y1], 0, 90, fill=fill)


def create_gradient(draw, width, height, color1, color2):
    """Create a vertical gradient."""
    for y in range(height):
        ratio = y / height
        r = int(color1[0] + (color2[0] - color1[0]) * ratio)
        g = int(color1[1] + (color2[1] - color1[1]) * ratio)
        b = int(color1[2] + (color2[2] - color1[2]) * ratio)
        draw.line([(0, y), (width, y)], fill=(r, g, b))


def draw_crop_corners(draw, cx, cy, size, thickness, color):
    """Draw crop corner brackets (L-shaped corners)."""
    half = size // 2
    arm = size // 3

    # Top-left corner
    draw.rectangle([cx - half, cy - half, cx - half + arm, cy - half + thickness], fill=color)
    draw.rectangle([cx - half, cy - half, cx - half + thickness, cy - half + arm], fill=color)

    # Top-right corner
    draw.rectangle([cx + half - arm, cy - half, cx + half, cy - half + thickness], fill=color)
    draw.rectangle([cx + half - thickness, cy - half, cx + half, cy - half + arm], fill=color)

    # Bottom-left corner
    draw.rectangle([cx - half, cy + half - thickness, cx - half + arm, cy + half], fill=color)
    draw.rectangle([cx - half, cy + half - arm, cx - half + thickness, cy + half], fill=color)

    # Bottom-right corner
    draw.rectangle([cx + half - arm, cy + half - thickness, cx + half, cy + half], fill=color)
    draw.rectangle([cx + half - thickness, cy + half - arm, cx + half, cy + half], fill=color)


def draw_scissors(draw, cx, cy, size, color):
    """Draw a simple scissors/cut icon."""
    # Two diagonal lines forming an X (the blades)
    t = size // 12
    draw.line([(cx - size // 4, cy - size // 4), (cx + size // 8, cy + size // 8)],
              fill=color, width=t)
    draw.line([(cx + size // 4, cy - size // 4), (cx - size // 8, cy + size // 8)],
              fill=color, width=t)
    # Two small circles (the handles)
    r = size // 10
    draw.ellipse([cx - size // 4 - r, cy - size // 4 - r,
                  cx - size // 4 + r, cy - size // 4 + r], outline=color, width=t)
    draw.ellipse([cx + size // 4 - r, cy - size // 4 - r,
                  cx + size // 4 + r, cy - size // 4 + r], outline=color, width=t)


def generate_icon(size, filename):
    """Generate the app icon at the given size."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Background gradient (purple theme matching COLORS.primary)
    margin = int(size * 0.0)
    create_gradient(draw, size, size, (108, 99, 255), (75, 55, 200))

    # Rounded rectangle background
    bg = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    bg_draw = ImageDraw.Draw(bg)
    radius = int(size * 0.22)
    draw_rounded_rect(bg_draw, [margin, margin, size - margin, size - margin],
                      radius, (108, 99, 255))

    # Apply gradient within rounded rect
    gradient = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gradient_draw = ImageDraw.Draw(gradient)
    create_gradient(gradient_draw, size, size, (108, 99, 255), (65, 45, 180))

    # Composite: gradient masked by rounded rect
    result = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    result.paste(gradient, mask=bg.split()[3])

    draw = ImageDraw.Draw(result)

    cx = size // 2
    cy = size // 2

    # Draw a stylized image/photo icon in the center
    img_size = int(size * 0.35)
    img_half = img_size // 2
    t = max(int(size * 0.02), 2)

    # Photo rectangle outline
    draw.rectangle([cx - img_half, cy - img_half, cx + img_half, cy + img_half],
                   outline=(255, 255, 255, 200), width=t)

    # Small mountain/landscape inside the photo
    mountain_points = [
        (cx - img_half + t * 2, cy + img_half - t * 2),
        (cx - img_half + img_size // 3, cy),
        (cx, cy + img_half // 3),
        (cx + img_half // 4, cy - img_half // 4),
        (cx + img_half - t * 2, cy + img_half - t * 2),
    ]
    draw.polygon(mountain_points, fill=(255, 255, 255, 100))

    # Sun circle
    sun_r = int(size * 0.04)
    draw.ellipse([cx + img_half // 3 - sun_r, cy - img_half + img_half // 3 - sun_r,
                  cx + img_half // 3 + sun_r, cy - img_half + img_half // 3 + sun_r],
                 fill=(255, 255, 255, 200))

    # Draw crop corner brackets around the photo
    crop_size = int(size * 0.55)
    crop_thickness = max(int(size * 0.035), 3)
    draw_crop_corners(draw, cx, cy, crop_size, crop_thickness, (255, 255, 255, 255))

    # "AUTO" text at bottom
    try:
        font_size = int(size * 0.09)
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
    except (IOError, OSError):
        font = ImageFont.load_default()

    text = "AUTO"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    text_x = cx - tw // 2
    text_y = cy + int(size * 0.3)
    draw.text((text_x, text_y), text, fill=(255, 255, 255, 230), font=font)

    result.save(os.path.join(ASSETS_DIR, filename))
    print(f"Generated {filename} ({size}x{size})")
    return result


def generate_adaptive_icon(size, filename):
    """Generate adaptive icon foreground (Android) - no background, just the symbol."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    cx = size // 2
    cy = size // 2

    # Crop corners + photo icon in white
    img_size = int(size * 0.25)
    img_half = img_size // 2
    t = max(int(size * 0.015), 2)
    color = (108, 99, 255, 255)

    draw.rectangle([cx - img_half, cy - img_half, cx + img_half, cy + img_half],
                   outline=color, width=t)

    crop_size = int(size * 0.4)
    crop_thickness = max(int(size * 0.025), 3)
    draw_crop_corners(draw, cx, cy, crop_size, crop_thickness, color)

    img.save(os.path.join(ASSETS_DIR, filename))
    print(f"Generated {filename} ({size}x{size})")


def generate_splash(width, height, filename):
    """Generate a simple splash screen."""
    img = Image.new('RGBA', (width, height), (26, 26, 46, 255))
    draw = ImageDraw.Draw(img)

    cx = width // 2
    cy = height // 2

    # Crop corners icon centered
    crop_size = int(min(width, height) * 0.25)
    crop_thickness = max(int(min(width, height) * 0.02), 4)
    draw_crop_corners(draw, cx, cy - 40, crop_size, crop_thickness, (108, 99, 255, 255))

    # App name
    try:
        font_size = int(min(width, height) * 0.05)
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
    except (IOError, OSError):
        font = ImageFont.load_default()

    text = "AutoCrop"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    draw.text((cx - tw // 2, cy + crop_size // 2 + 20), text,
              fill=(255, 255, 255, 230), font=font)

    img.save(os.path.join(ASSETS_DIR, filename))
    print(f"Generated {filename} ({width}x{height})")


if __name__ == '__main__':
    os.makedirs(ASSETS_DIR, exist_ok=True)

    # Main app icon (1024x1024 for App Store / Play Store)
    generate_icon(1024, 'icon.png')

    # Adaptive icon foreground for Android
    generate_adaptive_icon(1024, 'adaptive-icon.png')

    # Favicon for web
    generate_icon(48, 'favicon.png')

    # Splash screen
    generate_splash(1284, 2778, 'splash.png')

    print("All assets generated!")
