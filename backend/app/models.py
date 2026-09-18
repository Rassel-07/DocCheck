from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Any

class LineItem(BaseModel):
    description: str = Field(description="Description of the item or service")
    quantity: float = Field(description="Quantity purchased")
    unit_price: float = Field(description="Unit price per item")
    amount: float = Field(description="Total amount for this line item")

class ConfidenceScores(BaseModel):
    vendor: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")
    date: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")
    line_items: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")
    subtotal: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")
    tax: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")
    total: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")
    currency: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score from 0.0 to 1.0")

class DocumentExtractionResponse(BaseModel):
    vendor: str = Field(description="Vendor, seller, or merchant name")
    date: str = Field(description="Transaction date in ISO 8601 format (YYYY-MM-DD)")
    line_items: List[LineItem] = Field(default_factory=list, description="List of line items")
    subtotal: float = Field(description="Subtotal before taxes")
    tax: float = Field(description="Tax or VAT amount")
    total: float = Field(description="Final total amount")
    currency: str = Field(description="3-letter currency code e.g. USD, EUR, INR, GBP")
    confidence: ConfidenceScores = Field(description="Confidence score for each top-level field")

class ConfirmPayload(BaseModel):
    vendor: str
    date: str
    line_items: List[LineItem] = Field(default_factory=list)
    subtotal: float
    tax: float
    total: float
    currency: str

class ExtractionRecordResponse(BaseModel):
    id: int
    filename: str
    file_path: str
    owner_id: Optional[str] = Field(default="default_user", description="Owner user ID")
    extracted_data: DocumentExtractionResponse
    guardrail_flags: List[str] = Field(default_factory=list, description="List of guardrail validation failure flags")
    status: str = Field(default="needs_review", description="Status: clean | needs_review | confirmed")
    confirmed_data: Optional[Dict[str, Any]] = Field(default=None, description="Human verified ground truth")
    confirmed_at: Optional[str] = Field(default=None)
    created_at: str
