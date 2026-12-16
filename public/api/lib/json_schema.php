<?php
declare(strict_types=1);

/**
 * Minimal JSON Schema (draft 2020-12 subset) validator used for template package manifests.
 *
 * Supported keywords: $ref (local "#/$defs/..." only), type, const, enum, properties, required,
 * additionalProperties (bool or schema), items, minItems, maxItems, uniqueItems, minLength,
 * maxLength, pattern, minimum, maximum, anyOf, allOf, oneOf, not.
 * Unknown keywords are ignored (annotation keywords such as description/default/$id).
 *
 * Data must be decoded with json_decode($json, false) so that objects and arrays stay distinct.
 */

final class JsonSchemaValidator
{
    /** @var array<int, string> */
    private array $errors = [];
    private int $maxErrors;
    private object $root;

    public function __construct(object $rootSchema, int $maxErrors = 50)
    {
        $this->root = $rootSchema;
        $this->maxErrors = $maxErrors;
    }

    /** @return array<int, string> list of human-readable errors (empty when valid) */
    public function validate(mixed $data): array
    {
        $this->errors = [];
        $this->check($data, $this->root, '$', 0);
        return $this->errors;
    }

    private function fail(string $path, string $msg): void
    {
        if (count($this->errors) < $this->maxErrors) {
            $this->errors[] = $path . ': ' . $msg;
        }
    }

    private function resolveRef(string $ref): object
    {
        if (!str_starts_with($ref, '#/')) {
            throw new InvalidArgumentException('Only local $ref values are supported: ' . $ref);
        }
        $node = $this->root;
        foreach (explode('/', substr($ref, 2)) as $part) {
            $part = str_replace(['~1', '~0'], ['/', '~'], $part);
            if (!is_object($node) || !property_exists($node, $part)) {
                throw new InvalidArgumentException('Unresolvable $ref: ' . $ref);
            }
            $node = $node->{$part};
        }
        if (!is_object($node)) {
            throw new InvalidArgumentException('Invalid $ref target: ' . $ref);
        }
        return $node;
    }

    private static function typeOf(mixed $v): string
    {
        if (is_null($v)) return 'null';
        if (is_bool($v)) return 'boolean';
        if (is_int($v)) return 'integer';
        if (is_float($v)) return 'number';
        if (is_string($v)) return 'string';
        if (is_array($v)) return 'array';
        return 'object';
    }

    private static function matchesType(mixed $v, string $type): bool
    {
        $actual = self::typeOf($v);
        if ($type === 'number') {
            return $actual === 'number' || $actual === 'integer';
        }
        if ($type === 'integer') {
            return $actual === 'integer' || ($actual === 'number' && floor((float)$v) === (float)$v);
        }
        return $actual === $type;
    }

    private static function equal(mixed $a, mixed $b): bool
    {
        return json_encode($a) === json_encode($b);
    }

    /** Validates without recording errors (used by anyOf/oneOf/not). */
    private function quietlyValid(mixed $data, object $schema, string $path, int $depth): bool
    {
        $saved = $this->errors;
        $this->errors = [];
        $this->check($data, $schema, $path, $depth);
        $ok = $this->errors === [];
        $this->errors = $saved;
        return $ok;
    }

    private function check(mixed $data, mixed $schema, string $path, int $depth): void
    {
        if ($depth > 64) {
            $this->fail($path, 'schema nesting too deep');
            return;
        }
        if ($schema === true) return;
        if ($schema === false) {
            $this->fail($path, 'value is not allowed');
            return;
        }
        if (!is_object($schema)) return;

        if (isset($schema->{'$ref'})) {
            $this->check($data, $this->resolveRef((string)$schema->{'$ref'}), $path, $depth + 1);
        }

        if (isset($schema->type)) {
            $types = is_array($schema->type) ? $schema->type : [$schema->type];
            $ok = false;
            foreach ($types as $t) {
                if (self::matchesType($data, (string)$t)) { $ok = true; break; }
            }
            if (!$ok) {
                $this->fail($path, 'expected ' . implode('|', $types) . ', got ' . self::typeOf($data));
                return;
            }
        }

        if (property_exists($schema, 'const') && !self::equal($data, $schema->const)) {
            $this->fail($path, 'must equal ' . json_encode($schema->const));
        }
        if (isset($schema->enum) && is_array($schema->enum)) {
            $found = false;
            foreach ($schema->enum as $opt) {
                if (self::equal($data, $opt)) { $found = true; break; }
            }
            if (!$found) {
                $this->fail($path, 'must be one of ' . json_encode($schema->enum));
            }
        }

        if (is_string($data)) {
            $len = mb_strlen($data, 'UTF-8');
            if (isset($schema->minLength) && $len < (int)$schema->minLength) $this->fail($path, "shorter than {$schema->minLength}");
            if (isset($schema->maxLength) && $len > (int)$schema->maxLength) $this->fail($path, "longer than {$schema->maxLength}");
            if (isset($schema->pattern)) {
                $re = '/' . str_replace('/', '\/', (string)$schema->pattern) . '/u';
                $m = @preg_match($re, $data);
                if ($m !== 1) $this->fail($path, 'does not match pattern ' . $schema->pattern);
            }
        }

        if (is_int($data) || is_float($data)) {
            if (isset($schema->minimum) && $data < $schema->minimum) $this->fail($path, "below minimum {$schema->minimum}");
            if (isset($schema->maximum) && $data > $schema->maximum) $this->fail($path, "above maximum {$schema->maximum}");
        }

        if (is_array($data)) {
            $n = count($data);
            if (isset($schema->minItems) && $n < (int)$schema->minItems) $this->fail($path, "fewer than {$schema->minItems} items");
            if (isset($schema->maxItems) && $n > (int)$schema->maxItems) $this->fail($path, "more than {$schema->maxItems} items");
            if (!empty($schema->uniqueItems)) {
                $seen = [];
                foreach ($data as $item) {
                    $k = json_encode($item);
                    if (isset($seen[$k])) { $this->fail($path, 'items must be unique'); break; }
                    $seen[$k] = true;
                }
            }
            if (isset($schema->items)) {
                foreach ($data as $i => $item) {
                    $this->check($item, $schema->items, $path . '[' . $i . ']', $depth + 1);
                }
            }
        }

        if (is_object($data)) {
            $props = isset($schema->properties) && is_object($schema->properties) ? $schema->properties : new stdClass();
            if (isset($schema->required) && is_array($schema->required)) {
                foreach ($schema->required as $req) {
                    if (!property_exists($data, (string)$req)) $this->fail($path, "missing required property '{$req}'");
                }
            }
            foreach (get_object_vars($data) as $key => $value) {
                $childPath = $path . '.' . $key;
                if (property_exists($props, (string)$key)) {
                    $this->check($value, $props->{$key}, $childPath, $depth + 1);
                } elseif (property_exists($schema, 'additionalProperties')) {
                    if ($schema->additionalProperties === false) {
                        $this->fail($childPath, 'property is not allowed');
                    } elseif (is_object($schema->additionalProperties)) {
                        $this->check($value, $schema->additionalProperties, $childPath, $depth + 1);
                    }
                }
            }
        }

        if (isset($schema->allOf) && is_array($schema->allOf)) {
            foreach ($schema->allOf as $sub) $this->check($data, $sub, $path, $depth + 1);
        }
        if (isset($schema->anyOf) && is_array($schema->anyOf)) {
            $ok = false;
            foreach ($schema->anyOf as $sub) {
                if ($this->quietlyValid($data, $sub, $path, $depth + 1)) { $ok = true; break; }
            }
            if (!$ok) $this->fail($path, 'does not match any allowed shape');
        }
        if (isset($schema->oneOf) && is_array($schema->oneOf)) {
            $count = 0;
            foreach ($schema->oneOf as $sub) {
                if ($this->quietlyValid($data, $sub, $path, $depth + 1)) $count++;
            }
            if ($count !== 1) $this->fail($path, 'must match exactly one allowed shape');
        }
        if (isset($schema->not) && is_object($schema->not) && $this->quietlyValid($data, $schema->not, $path, $depth + 1)) {
            $this->fail($path, 'matches a disallowed shape');
        }
    }
}
