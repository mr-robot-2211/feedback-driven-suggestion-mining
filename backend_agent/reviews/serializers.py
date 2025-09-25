from rest_framework import serializers
from .models import Review, Prompt, FeedbackSession

class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = [
            'id', 'text', 'extracted_suggestion', 'verdict', 'cluster_id', 
            'feedback_val', 'feedback_comment', 'needs_improvement',
            'improvement_comment', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

class ReviewUploadSerializer(serializers.Serializer):
    csv_file = serializers.FileField()
    
    def validate_csv_file(self, value):
        if not value.name.endswith('.csv'):
            raise serializers.ValidationError("File must be a CSV file.")
        return value

class ReviewFeedbackSerializer(serializers.Serializer):
    review_id = serializers.IntegerField()
    is_accurate = serializers.BooleanField()
    accuracy_comment = serializers.CharField(required=False, allow_blank=True)
    needs_improvement = serializers.BooleanField(required=False, default=False)
    improvement_comment = serializers.CharField(required=False, allow_blank=True)

class ReviewImprovementSerializer(serializers.Serializer):
    review_id = serializers.IntegerField()
    needs_improvement = serializers.BooleanField()
    improvement_comment = serializers.CharField(required=False, allow_blank=True)
class PromptSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prompt
        fields = [
            'id', 'type', 'content', 'version', 'is_active', 
            'performance_score', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class FeedbackSessionSerializer(serializers.ModelSerializer):
    accuracy_rate = serializers.ReadOnlyField()
    
    class Meta:
        model = FeedbackSession
        fields = [
            'id', 'session_name', 'total_reviews', 'accurate_count', 
            'inaccurate_count', 'improvement_applied', 'accuracy_rate',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


