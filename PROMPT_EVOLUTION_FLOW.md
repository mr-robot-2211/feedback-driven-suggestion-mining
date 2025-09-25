# Prompt Evolution System - Fixed Implementation

## The Problem (Before Fix)
```
extract_suggestions() → get_or_create() → Always creates new prompt
                     ↓
                 Ignores improved prompts from feedback system
```

## The Solution (After Fix)
```
1. User submits feedback → submit_feedback()
2. System improves prompts → improve_prompts()
3. New prompt created with version+1 and is_active=True
4. Old prompt deactivated (is_active=False)
5. extract_suggestions() → Gets current active prompt
6. Uses improved prompt for extraction
```

## Detailed Flow

### 1. Initial State
- Default prompt created: "Extract actionable suggestions..."
- Version: 1, is_active: True

### 2. Feedback Collection
- User rates extraction accuracy
- User provides improvement comments
- Data stored in Review model

### 3. Prompt Improvement
- `improve_prompts()` analyzes feedback patterns
- AI generates improved prompt based on feedback
- New prompt created with:
  - Version: current_version + 1
  - is_active: True
  - performance_score: calculated accuracy rate
- Old prompt deactivated: is_active: False

### 4. Extraction with Evolved Prompt
- `extract_suggestions()` calls:
  ```python
  extraction_prompt = Prompt.objects.filter(type='extraction', is_active=True).first()
  suggestion = extract_suggestion(review.text, model=selected_model, custom_prompt=extraction_prompt.content)
  ```

## Key Changes Made

1. **Fixed extract_suggestions()**: Now gets current active prompt instead of creating new one
2. **Added custom_prompt parameter**: OpenRouter service now accepts custom prompts
3. **Dynamic prompt usage**: Each extraction uses the latest improved prompt
4. **Version tracking**: Each improvement creates a new version
5. **Performance scoring**: Prompts are scored based on accuracy feedback

## Benefits

- ✅ Prompts evolve based on user feedback
- ✅ Each extraction uses the most improved prompt
- ✅ Version history is maintained
- ✅ Performance tracking enables prompt optimization
- ✅ Continuous improvement loop is closed

## Test Coverage

Added comprehensive test case that verifies:
- Initial prompt creation
- Feedback submission
- Prompt improvement
- Version increment
- Old prompt deactivation
- New prompt activation


