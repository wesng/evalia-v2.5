import { describe, expect, test } from 'vitest';
import { RobustCitationParser } from '../../app/(authenticated)/chat/components/RobustCitationParser';

describe('RobustCitationParser', () => {
  describe('parseMessage', () => {
    test('should clean up malformed citation JSON blocks', () => {
      const malformedContent = `The Data Processing Agreement (DPA) in question includes provisions for international data transfers.

,
{
"id": "2",
"claim": "Any transfer of personal data to third countries or international organizations by the Processor shall only occur on the basis of documented instructions from the Controller and must comply with Chapter V of the GDPR.",
"pageNumber": 6,
"textSnippet": "Any transfer of personal data to third countries or international organisations by the Processor shall only occur on the basis of documented instructions from the Controller and shall always take place in compliance with Chapter V GDPR.",
"confidence": "high"
},
{
"id": "3", 
"claim": "Transfers to the United States occur on the basis of the data importer's certification under the EU-U.S. Data Privacy Framework.",
"pageNumber": 16,
"textSnippet": "Transfers to the United States occur on the basis of the data importer's certification under the EU-U.S. Data Privacy Framework.",
"confidence": "high"
}
]
}`;

      const result = RobustCitationParser.parseMessage(malformedContent);
      
      // Should extract valid content without the malformed JSON
      expect(result.content).toContain('The Data Processing Agreement (DPA)');
      expect(result.content).not.toContain('"id": "2"');
      expect(result.content).not.toContain('"claim":');
      expect(result.content).not.toContain('"pageNumber":');
      
      // Should have empty citations since the JSON was malformed
      expect(result.citations).toHaveLength(0);
    });

    test('should handle well-formed citation blocks', () => {
      const wellFormedContent = `This is some content.

CITATIONS:
{
  "citations": [
    {
      "id": "1",
      "claim": "Test claim",
      "pageNumber": 5,
      "textSnippet": "Test snippet",
      "confidence": "high"
    }
  ]
}`;

      const result = RobustCitationParser.parseMessage(wellFormedContent);
      
      expect(result.content).toBe('This is some content.');
      expect(result.citations).toHaveLength(1);
      expect(result.citations[0].id).toBe('1');
      expect(result.citations[0].claim).toBe('Test claim');
    });

    test('should handle markdown code block citations', () => {
      const markdownContent = `Some analysis here.

CITATIONS:
\`\`\`json
{
  "citations": [
    {
      "id": "1", 
      "claim": "Test claim",
      "pageNumber": 3,
      "textSnippet": "Test snippet",
      "confidence": "medium"
    }
  ]
}
\`\`\``;

      const result = RobustCitationParser.parseMessage(markdownContent);
      
      expect(result.content).toBe('Some analysis here.');
      expect(result.citations).toHaveLength(1);
      expect(result.citations[0].pageNumber).toBe(3);
    });

    test('should clean up orphaned JSON arrays', () => {
      const orphanedArrayContent = `Analysis text here.

[
  {
    "id": "1",
    "pageNumber": 5,
    "claim": "Some claim"
  }
]

More text.`;

      const result = RobustCitationParser.parseMessage(orphanedArrayContent);
      
      expect(result.content).toContain('Analysis text here.');
      expect(result.content).toContain('More text.');
      expect(result.content).not.toContain('"id": "1"');
      expect(result.citations).toHaveLength(0);
    });
  });
}); 